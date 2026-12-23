// Asks a model everything in cases.ts, with the site's own prompt, tools and loop, and checks the filters it chose.
import type { LanguageModel } from "ai";
import type { Engine, SearchArgs } from "~/domain/engine/index.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import type { ToolCall } from "~/features/search/state.ts";
import { askModel, type Round } from "~/server/ask/loop.ts";
import { type Connection, modelNamed } from "~/server/ask/model.ts";
import { CASES, type Case } from "./cases.ts";

/** Ways to say a wish. They rank homes rather than rule them out, so adding one is not a mistake. */
const SOFT = new Set(["prefer", "vibes", "close_to", "sort", "limit"]);
/** So that "by 1 February" means the same every time. */
const TODAY = new Date("2026-12-23T03:00:00Z");
const AT_ONCE = 4;
/** Tells Japanese from an English request with "20万円" in it. */
const KANA = /[ぁ-んァ-ヶ]/;
// Loaded here because Vite, which runs this for run.mts, loads nothing more once the file has started.
const catalogue = await loadCatalogue();

export interface Outcome {
  ask: string;
  /** What was wrong with it, in words. Empty if nothing was. */
  wrong: string[];
  seconds: number;
  tokensIn: number;
  tokensOut: number;
}

const plain = (v: unknown) => JSON.stringify(Array.isArray(v) ? v.toSorted() : v)?.toLowerCase();
const same = (a: unknown, b: unknown) => plain(a) === plain(b);

/** What a search gets wrong for a request. The first search counts: a later one may have been loosened on purpose. */
export function mistakes({ want, wishes = [] }: Case, trace: readonly ToolCall[], engine: Engine): string[] {
  const first = trace.find(([name]) => name === "search_listings");
  if (!first) return ["did not search"];
  // As the engine reads them: checked, and nothing empty.
  const got = engine.match(first[1] as SearchArgs).args;
  const missed = wishes.filter((w) => !(got.prefer && w in got.prefer) && !(got.close_to && w in got.close_to) && !got.vibes?.includes(w)).map((w) => `missed the wish: ${w}`);
  const readings = [want].flat().map((reading) => {
    const right = engine.match(reading).args as Record<string, unknown>;
    const chosen = got as Record<string, unknown>;
    const keys = new Set([...Object.keys(right), ...Object.keys(chosen)].filter((k) => !SOFT.has(k)));
    return [...keys].filter((k) => !same(right[k], chosen[k])).map((k) => `${k}: ${JSON.stringify(chosen[k]) ?? "missing"}, not ${JSON.stringify(right[k]) ?? "asked for"}`);
  });
  return [...readings.reduce((best, r) => (r.length < best.length ? r : best)), ...missed];
}

async function ask(model: LanguageModel, one: Case): Promise<Outcome> {
  const rounds: Round[] = [];
  const start = performance.now();
  const { before } = one;
  const wrong: string[] = [];
  const turns = before ? [{ ...before, answer: "Here are three that fit.", shown: [] }] : [];
  const request = { question: one.ask, locale: one.page ?? ("en" as const), turns, args: before?.args ?? {}, byHand: false, pinned: [], view: null };
  for await (const event of askModel({ model, catalogue, request, signal: AbortSignal.timeout(90_000), now: TODAY, onRound: (r) => rounds.push(r) })) {
    if (event.type === "error") wrong.push(`error: ${event.code}`);
    if (event.type !== "done") continue;
    const { answer } = event;
    wrong.push(...mistakes(one, answer.trace, catalogue.engine));
    if (answer.args && catalogue.engine.match(answer.args).hits.length && !answer.picks.length) wrong.push("picked no homes");
    if (KANA.test(one.ask) && !KANA.test(answer.text)) wrong.push("did not answer in Japanese");
    if (/^\s*[-*#] |\*\*/m.test(answer.text)) wrong.push("used markdown");
  }
  const sum = (key: "in" | "out") => rounds.reduce((total, r) => total + (r[key] ?? 0), 0);
  const seconds = (performance.now() - start) / 1000;
  return { ask: one.ask, wrong: seconds > 89 ? ["took too long"] : wrong, seconds, tokensIn: sum("in"), tokensOut: sum("out") };
}

export async function compare(name: string, connection: Connection, cases = CASES): Promise<Outcome[]> {
  const outcomes: Outcome[] = [];
  const left = [...cases.entries()];
  const worker = async () => {
    for (let next = left.shift(); next; next = left.shift()) outcomes[next[0]] = await ask(modelNamed(name, connection), next[1]);
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return outcomes;
}

export function report(name: string, outcomes: Outcome[]): string {
  const right = outcomes.filter((o) => !o.wrong.length).length;
  const times = outcomes.map((o) => o.seconds).toSorted((a, b) => a - b);
  const average = (key: "tokensIn" | "tokensOut") => Math.round(outcomes.reduce((sum, o) => sum + o[key], 0) / outcomes.length);
  return [
    `\n${name}: ${right} of ${outcomes.length} right`,
    `  usual time ${times[Math.floor(times.length / 2)].toFixed(1)} s, slowest ${times.at(-1)?.toFixed(1)} s; tokens for each search: ${average("tokensIn")} in, ${average("tokensOut")} out`,
    ...outcomes.filter((o) => o.wrong.length).map((o) => `  ✗ ${o.ask}\n      ${o.wrong.join("\n      ")}`),
  ].join("\n");
}
