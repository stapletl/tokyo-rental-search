import { jsonSchema, type ToolSet, tool } from "ai";
import { z } from "zod";
import { type Engine, type SearchArgs, TOOLS, type ToolName } from "~/domain/engine/index.ts";
import type { Progress } from "~/features/assistant/protocol.ts";
import type { Pick, ToolCall } from "~/features/search/state.ts";
import { withJapaneseNames } from "./japanese.ts";

const MOST_PICKS = 3;
const ShowHomes = z.object({ homes: z.array(z.object({ id: z.string(), why: z.string().max(300) })).min(1) });

type Schema = Parameters<typeof jsonSchema>[0];
/** The engine's own tools, and one that shows homes on the page. The list is the same for every request, so that it can be cached. */
export const modelTools: { name: string; description: string; inputSchema: Schema }[] = [
  ...TOOLS.map(({ name, description, inputSchema }) => {
    if (name !== "search_listings") return { name, description, inputSchema: inputSchema as Schema };
    // The model can keep to a drawn area without being told where it is.
    const { map_shape: _, ...properties } = inputSchema.properties as Record<string, unknown>;
    const in_drawn_area = { type: "boolean", description: "Keep to the area the person drew on the map. Only when a note says they have drawn one" };
    return { name, description, inputSchema: { ...inputSchema, properties: { ...properties, in_drawn_area } } as Schema };
  }),
  {
    name: "show_homes",
    description: "Show your best picks first on the page, each with a short reason.",
    inputSchema: {
      type: "object",
      required: ["homes"],
      properties: {
        homes: {
          type: "array",
          maxItems: MOST_PICKS,
          items: { type: "object", required: ["id", "why"], properties: { id: { type: "string" }, why: { type: "string", description: "Under 18 words" } } },
        },
      },
    },
  },
];

/** Runs the tools for one request, and remembers what they led to. */
export class ToolDesk {
  /** The last search, which becomes the filters on the page. */
  args: SearchArgs | null = null;
  picks: Pick[] = [];
  readonly trace: ToolCall[] = [];
  /** What the last search found, for the page. */
  progress: Progress | null = null;
  private readonly engine: Engine;
  private readonly drawn: SearchArgs["map_shape"];

  private readonly japanese: boolean;

  /** `japanese`: the answer will be in Japanese, so results come with the Japanese names. */
  constructor(engine: Engine, drawn: SearchArgs["map_shape"], japanese = false) {
    this.engine = engine;
    this.drawn = drawn;
    this.japanese = japanese;
  }
  private told(result: unknown, args?: SearchArgs): string {
    return JSON.stringify(this.japanese ? withJapaneseNames(this.engine, result, args) : result);
  }

  /** The tools as the AI SDK takes them. It passes what `run` throws on to the model. */
  get tools(): ToolSet {
    return Object.fromEntries(
      modelTools.map(({ name, description, inputSchema }) => [
        name,
        tool({ description, inputSchema: jsonSchema(inputSchema), execute: (input: unknown) => this.run(name, input) }),
      ]),
    );
  }

  /** The result for the model. Throws an error it can read and act on: the engine checks every argument. */
  run(name: string, input: unknown): string {
    if (name === "show_homes") return this.show(input);
    const { in_drawn_area, ...args } = (input ?? {}) as SearchArgs & { in_drawn_area?: boolean };
    if (name !== "search_listings") {
      const result = this.engine.call(name as ToolName, input);
      this.trace.push([name, input]);
      return this.told(result);
    }
    if (in_drawn_area && this.drawn) args.map_shape = this.drawn;
    const result = this.engine.call("search_listings", args);
    this.trace.push([name, input]);
    // As the engine read them: names spelled as in the data, and nothing empty.
    const { limit: _, ...filters } = this.engine.match(args).args;
    this.args = filters;
    this.picks = [];
    const good = result.good_fits;
    this.progress = result.total_matches ? { type: "found", homes: good || result.total_matches, good: !!good } : { type: "nothing" };
    return this.told(result, filters);
  }

  private show(input: unknown): string {
    const parsed = ShowHomes.safeParse(input);
    if (!parsed.success) throw new Error('"homes" must be a list of 1 to 3, each with an "id" and a short "why".');
    this.picks = parsed.data.homes.slice(0, MOST_PICKS).map(({ id, why }) => ({ id: this.engine.get({ id }).id, why }));
    return "Shown.";
  }
}
