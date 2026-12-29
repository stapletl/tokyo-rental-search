// What each tool call in a chat sent and got back, for whoever opens it. The homes answer for real (desk.ts). The rest are examples, as
// nothing runs behind them, and they say the same as the words of the chat.
import { EMMA, IN_SHIBUYA, NEW_HOME } from "./asks.ts";
import type { Call, Found } from "./desk.ts";
import { INQUIRIES, type Scene, type Team } from "./scenes.ts";

const SATURDAY = "2027-01-09";
const LAST_MONTH = "2026-12";

type Answers = Record<string, [args: Record<string, unknown>, received: unknown]>;

function examples({ id, brief }: Scene, { calls }: Found): Answers {
  const ids = calls.sales[0].received.results.map((home) => home.id);
  const all: Record<Team, Answers> = {
    sales: {
      get_request: [{ client: "Emma" }, { said: brief?.said, filters: EMMA, no_filter_for: brief?.open }],
      check_availability: [{ ids }, { available: ids, taken: [] }],
      find_free_times: [{ date: SATURDAY }, { free: ["10:00-13:00"] }],
    },
    listings: {
      get_last_ad: [{ id: NEW_HOME }, { id: NEW_HOME, layout: "1DK", station: "Fuchu", walk_minutes: 5, pets: "none" }],
      draft_ad: [
        { id: NEW_HOME, languages: ["en", "ja"] },
        { status: "draft", facts: { layout: "ok", year_built: "ok", furnished: "ok", walk_minutes: "ok", pets: "differs from the last ad" } },
      ],
    },
    marketing: {
      count_empty_searches: [{ month: LAST_MONTH }, { most_common: { filters: IN_SHIBUYA, searches: 41 } }],
      draft_guide: [{ topic: "A dog and two bedrooms near Shibuya", languages: ["en", "ja"] }, { status: "draft" }],
      draft_newsletter: [{ from: "guide", max_words: 80 }, { status: "draft" }],
    },
    management: {
      count_inquiries: [{ month: LAST_MONTH }, Object.fromEntries(Object.entries(INQUIRIES).map(([source, { inquiries }]) => [source, inquiries]))],
      match_contracts: [{ month: LAST_MONTH, by: "source" }, Object.fromEntries(Object.entries(INQUIRIES).map(([source, { contracts }]) => [source, contracts]))],
    },
  };
  return all[id];
}

export function exchanges(scene: Scene, found: Found): Record<string, Call[]> {
  const shown = Object.entries(examples(scene, found)).map(([name, [args, received]]) => [name, [{ sent: { name, arguments: args }, received }]]);
  const real = found.calls[scene.id] ?? [];
  return { ...Object.fromEntries(shown), ...(real.length ? { [real[0].sent.name]: real } : {}) };
}
