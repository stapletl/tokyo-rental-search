// Asks a model everything in cases.ts, with the site's own prompt, tool and loop, and checks the filters it chose.
import type { LanguageModel } from "ai";
import type { Engine, SearchArgs } from "~/domain/engine/index.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { askModel, type Round, type Thinking } from "~/server/ask/loop.ts";
import { type Connection, modelNamed } from "~/server/ask/model.ts";
import { CASES, type Case, SHAPE, UNSEEN, VIEW } from "./cases.ts";

/** Ways to say a wish. They rank homes rather than rule them out, so adding one is not a mistake. */
const SOFT = new Set(["prefer", "vibes", "close_to", "sort", "limit"]);
/** So that "by 1 February" means the same every time. */
const TODAY = new Date("2026-12-23T03:00:00Z");
// Loaded here because Vite, which runs this for run.mts, loads nothing more once the file has started.
const catalogue = await loadCatalogue();

export interface Outcome {
  ask: string;
  /** What was wrong with it, in words. Empty if nothing was. */
  wrong: string[];
  /** Wrong, but it finds the same homes as a right answer would: "1R or 1K" for a studio. */
  harmless: boolean;
  seconds: number;
  /** Of those: before the first word came, and lost on tries that failed. */
  waited: number;
  retried: number;
  /** Requests to the model. More than one means the engine turned a filter down. */
  rounds: number;
  /** How many of those were sent again because nothing came. */
  twice: number;
  /** How the last of them ended, in the AI SDK's words. */
  ended: string;
  tokensIn: number;
  tokensOut: number;
}

const plain = (v: unknown) => JSON.stringify(Array.isArray(v) ? v.toSorted() : v)?.toLowerCase();
const same = (a: unknown, b: unknown) => plain(a) === plain(b);

/** What the filters get wrong for a request. */
export function mistakes(one: Case, args: SearchArgs | null, engine: Engine, uncovered: string[] = []): string[] {
  return [...wrongFilters(one, args, engine), ...wrongQuotes(one, uncovered)];
}

/** What the page would wrongly say that it can't filter by, or fail to say. */
function wrongQuotes({ cannot = [] }: Case, uncovered: string[]): string[] {
  const about = (quote: string, words: string) => quote.toLowerCase().includes(words.toLowerCase());
  return [
    ...cannot.filter((words) => !uncovered.some((quote) => about(quote, words))).map((words) => `doesn't say that it can't filter by: ${words}`),
    ...uncovered.filter((quote) => !cannot.some((words) => about(quote, words))).map((quote) => `says that it can't filter by: ${quote}`),
  ];
}

function wrongFilters({ want, wishes = [], cannot }: Case, args: SearchArgs | null, engine: Engine): string[] {
  // Nothing to search for is right if no filter covers any of it.
  if (!args && cannot && want && !Array.isArray(want) && !Object.keys(want).length && !wishes.length) return [];
  if (!want) return args ? [`found filters in it: ${JSON.stringify(args)}`] : [];
  if (!args) return ["found no filters in it"];
  // As the engine reads them: checked, and nothing empty.
  const got = engine.match(args).args;
  const missed = wishes
    .filter((w) => !(got.prefer && w in got.prefer) && !(got.close_to && w in got.close_to) && !got.vibes?.some((v) => v === w))
    .map((w) => `missed the wish: ${w}`);
  // Other wishes are a matter of taste, but models take many things for a view.
  if (got.prefer?.view && !wishes.includes("view")) missed.push("wishes for a view that nobody asked for");
  const readings = [want].flat().map((reading) => {
    const right = engine.match(reading).args as Record<string, unknown>;
    const chosen = got as Record<string, unknown>;
    const keys = new Set([...Object.keys(right), ...Object.keys(chosen)].filter((k) => !SOFT.has(k)));
    return [...keys].filter((k) => !same(right[k], chosen[k])).map((k) => `${k}: ${JSON.stringify(chosen[k]) ?? "missing"}, not ${JSON.stringify(right[k]) ?? "asked for"}`);
  });
  return [...readings.reduce((best, r) => (r.length < best.length ? r : best)), ...missed];
}

/** Whether the filters let through the same homes as one of the right answers, wishes aside. */
function sameHomes({ want }: Case, args: SearchArgs, engine: Engine): boolean {
  const homes = (filters: SearchArgs) => {
    const firm = Object.fromEntries(Object.entries(filters).filter(([k]) => !SOFT.has(k)));
    return plain(engine.match(firm).hits.map((home) => home.id));
  };
  return [want ?? []].flat().some((right) => homes(right) === homes(args));
}

async function ask(modelWith: (onTwice: () => void) => LanguageModel, one: Case, thinking?: Thinking): Promise<Outcome> {
  const rounds: Round[] = [];
  let twice = 0;
  const model = modelWith(() => twice++);
  const start = performance.now();
  const request = { question: one.ask, shape: one.drawn ? SHAPE : null, view: VIEW };
  const reply = await askModel({ model, catalogue, request, signal: AbortSignal.timeout(90_000), now: TODAY, thinking, onRound: (r) => rounds.push(r) });
  const sum = (key: "in" | "out" | "waitMs" | "retryMs") => rounds.reduce((total, r) => total + (r[key] ?? 0), 0);
  const seconds = (performance.now() - start) / 1000;
  const failed = "code" in reply && reply.code !== "empty" ? [seconds > 89 ? "took too long" : `error: ${reply.code}`] : null;
  const args = "args" in reply ? reply.args : null;
  const wrong = failed ?? mistakes(one, args, catalogue.engine, reply.uncovered);
  return {
    ask: one.ask,
    wrong,
    harmless: !!args && !!wrong.length && !wrong.some((w) => w.startsWith("missed")) && sameHomes(one, args, catalogue.engine),
    seconds,
    waited: sum("waitMs") / 1000,
    retried: sum("retryMs") / 1000,
    rounds: rounds.length,
    twice,
    ended: rounds.at(-1)?.finishReason ?? "none",
    tokensIn: sum("in"),
    tokensOut: sum("out"),
  };
}

export interface Settings {
  cases?: Case[];
  thinking?: Thinking;
  /** Requests at the same time. Cloudflare takes 300 a minute, which a model that answers in a second reaches at 5. */
  atOnce?: number;
}

export async function compare(name: string, connection: Connection, { cases = [...CASES, ...UNSEEN], thinking, atOnce = 4 }: Settings = {}): Promise<Outcome[]> {
  const outcomes: Outcome[] = [];
  const left = [...cases.entries()];
  const worker = async () => {
    for (let next = left.shift(); next; next = left.shift()) outcomes[next[0]] = await ask((onTwice) => modelNamed(name, connection, onTwice), next[1], thinking);
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
  return outcomes;
}

export function report(name: string, outcomes: Outcome[]): string {
  const right = (some: Outcome[]) => `${some.filter((o) => !o.wrong.length).length} of ${some.length} right`;
  const unseen = outcomes.filter((o) => UNSEEN.some((c) => c.ask === o.ask));
  const middle = (of: (o: Outcome) => number) =>
    outcomes
      .map(of)
      .toSorted((a, b) => a - b)
      [Math.floor(outcomes.length / 2)].toFixed(1);
  const slowest = outcomes.toSorted((a, b) => b.seconds - a.seconds).slice(0, 3);
  const average = (key: "tokensIn" | "tokensOut") => Math.round(outcomes.reduce((sum, o) => sum + o[key], 0) / outcomes.length);
  return [
    `\n${name}: ${right(outcomes)}, and ${outcomes.filter((o) => o.harmless).length} more find the same homes${unseen.length ? `; ${right(unseen)} among those the prompt was not tuned for` : ""}`,
    `  usual time ${middle((o) => o.seconds)} s, of which ${middle((o) => o.waited)} s before the first word; tokens for each search: ${average("tokensIn")} in, ${average("tokensOut")} out`,
    `  ${outcomes.filter((o) => o.twice).length} asked twice because nothing came, and ${outcomes.filter((o) => o.seconds > 5).length} took over 5 s`,
    ...slowest.map(
      (o) =>
        `  slow: ${o.seconds.toFixed(1)} s, ${o.waited.toFixed(1)} before the first word, ${o.retried.toFixed(1)} on failed tries, ${o.rounds} round${o.rounds === 1 ? "" : "s"}, ${o.tokensOut} tokens out, ended in ${o.ended}: ${o.ask}`,
    ),
    ...outcomes.filter((o) => o.wrong.length).map((o) => `  ✗ ${o.ask}${o.harmless ? " (same homes)" : ""}\n      ${o.wrong.join("\n      ")}`),
  ].join("\n");
}
