import type { LanguageModelV4, LanguageModelV4CallOptions, LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { expect, it, vi } from "vitest";
import { askTwice } from "./twice.ts";

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((done, fail) => {
    setTimeout(done, ms);
    signal?.addEventListener("abort", () => fail(signal.reason));
  });

/** A model that says its name after a while, or fails. */
function speaker(name: string, ms: number, error?: string) {
  const seen = { asked: 0, stopped: false };
  const model = {
    specificationVersion: "v4",
    provider: "test",
    modelId: name,
    supportedUrls: {},
    async doStream({ abortSignal }: LanguageModelV4CallOptions) {
      seen.asked++;
      abortSignal?.addEventListener("abort", () => {
        seen.stopped = true;
      });
      const stream = new ReadableStream<LanguageModelV4StreamPart>({
        async start(controller) {
          controller.enqueue({ type: "stream-start", warnings: [] });
          try {
            await wait(ms, abortSignal);
            if (error) throw new Error(error);
            for (const delta of [name, "!"]) controller.enqueue({ type: "text-delta", id: "1", delta });
            controller.close();
          } catch (e) {
            controller.error(e);
          }
        },
      });
      return { stream };
    },
  } as unknown as LanguageModelV4;
  return { model, seen };
}
async function hear(first: ReturnType<typeof speaker>, spare: ReturnType<typeof speaker>, abortSignal?: AbortSignal) {
  const onTwice = vi.fn();
  const { stream } = await askTwice(first.model, spare.model, onTwice, 30).doStream({ prompt: [], abortSignal });
  let text = "";
  for await (const part of stream) if (part.type === "text-delta") text += part.delta;
  return { text, twice: onTwice.mock.calls.length };
}

it("asks once when the reply begins in time", async () => {
  const [a, b] = [speaker("a", 1), speaker("b", 1)];
  expect(await hear(a, b)).toEqual({ text: "a!", twice: 0 });
  expect(b.seen.asked).toBe(0);
});
it("goes on with the one that speaks first, and stops the other", async () => {
  const [a, b] = [speaker("a", 5000), speaker("b", 1)];
  expect(await hear(a, b)).toEqual({ text: "b!", twice: 1 });
  expect(a.seen.stopped).toBe(true);
  expect(b.seen.stopped).toBe(false);
  const [c, d] = [speaker("c", 60), speaker("d", 5000)];
  expect(await hear(c, d)).toEqual({ text: "c!", twice: 1 });
  expect(d.seen.stopped).toBe(true);
});
it("needs only one of them to work", async () => {
  expect((await hear(speaker("a", 60), speaker("b", 1, "busy"))).text).toBe("a!");
  expect((await hear(speaker("a", 40, "down"), speaker("b", 40))).text).toBe("b!");
  await expect(hear(speaker("a", 60, "down"), speaker("b", 1, "busy"))).rejects.toThrow("down");
});
it("passes on an early error at once, and stops both when the person does", async () => {
  const spare = speaker("b", 1);
  await expect(hear(speaker("a", 1, "down"), spare)).rejects.toThrow("down");
  expect(spare.seen.asked).toBe(0);
  const [a, b] = [speaker("a", 5000), speaker("b", 5000)];
  const person = new AbortController();
  setTimeout(() => person.abort(), 60);
  await expect(hear(a, b, person.signal)).rejects.toThrow();
  expect([a.seen.stopped, b.seen.stopped]).toEqual([true, true]);
});
