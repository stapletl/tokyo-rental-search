import type { LanguageModelV4, LanguageModelV4CallOptions, LanguageModelV4StreamPart, LanguageModelV4StreamResult } from "@ai-sdk/provider";

/** Most replies begin within a second and a half. One that hasn't by now is waiting in line, sometimes for 40 seconds. */
const PATIENCE_MS = 3000;

interface Started {
  result: LanguageModelV4StreamResult;
  /** What came up to the first word, which has been read already. */
  head: LanguageModelV4StreamPart[];
  rest: ReadableStreamDefaultReader<LanguageModelV4StreamPart>;
}

/** Sends the request and waits for the first word. What comes before it says nothing about the wait. */
async function begin(model: LanguageModelV4, options: LanguageModelV4CallOptions): Promise<Started> {
  const result = await model.doStream(options);
  const rest = result.stream.getReader();
  const head: LanguageModelV4StreamPart[] = [];
  for (;;) {
    const { done, value } = await rest.read();
    if (done) break;
    head.push(value);
    if (value.type !== "stream-start" && value.type !== "response-metadata") break;
  }
  return { result, head, rest };
}

/**
 * Asks `spare` the same if `model` is silent for too long, and goes on with whichever speaks first. The other is stopped.
 * The two should be the same model on different machines.
 */
export function askTwice(model: LanguageModelV4, spare: LanguageModelV4, onTwice: () => void, patience = PATIENCE_MS): LanguageModelV4 {
  return {
    specificationVersion: "v4",
    provider: model.provider,
    modelId: model.modelId,
    supportedUrls: model.supportedUrls,
    doGenerate: (options) => model.doGenerate(options),
    async doStream(options) {
      const stops = [new AbortController(), new AbortController()];
      const start = (which: LanguageModelV4, i: number) =>
        begin(which, { ...options, abortSignal: AbortSignal.any([stops[i].signal, ...(options.abortSignal ? [options.abortSignal] : [])]) }).then((started) => ({ ...started, i }));
      const first = start(model, 0);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const silent = new Promise<"silent">((done) => {
        timer = setTimeout(() => done("silent"), patience);
      });
      // An error within that time goes to the caller, who knows which ones are worth another try.
      const early = await Promise.race([first, silent]).finally(() => clearTimeout(timer));
      let won = early;
      if (won === "silent") {
        onTwice();
        const both = [first, start(spare, 1)];
        won = await Promise.any(both).catch(() => first);
        const other = 1 - won.i;
        stops[other].abort();
        both[other].then(({ rest }) => rest.cancel()).catch(() => {});
      }
      const { result, head, rest } = won;
      const stream = new ReadableStream<LanguageModelV4StreamPart>({
        async pull(controller) {
          const part = head.shift();
          if (part) return controller.enqueue(part);
          const { done, value } = await rest.read();
          if (done) controller.close();
          else controller.enqueue(value);
        },
        cancel: (reason) => rest.cancel(reason),
      });
      return { ...result, stream };
    },
  };
}
