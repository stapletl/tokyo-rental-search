// What each tool call in a chat sent and got back, for whoever opens it. What our data answers is real (desk.ts). The rest are examples, as
// nothing runs behind them, and they say the same as the words of the chat.
import { type Call, CHEAPER_HOME, NEW_HOME, type Step } from "./asks.ts";
import type { Found } from "./desk.ts";
import { PHOTOS, type SceneId } from "./scenes.ts";

export const TODAY = "2027-01-07";
const SATURDAY = "2027-01-09";

type Answers = Record<string, [args: Record<string, unknown>, received: unknown]>;

const examples = ({ stories }: Found): Partial<Record<SceneId, Answers>> => ({
  client: {
    find_free_times: [{ calendar: "Aiko", date: SATURDAY }, { free: ["10:00-13:00"] }],
    // Private, so that colleagues see that she is busy and not with whom. Nobody is invited: people write to clients.
    create_event: [{ calendar: "Aiko", title: "Viewings with Emma", date: SATURDAY, time: "10:00-13:00", private: true, invite: [] }, { status: "created" }],
  },
  followUps: {
    find_free_times: [{ calendar: "Aiko", date: TODAY }, { free: ["10:00-11:30"] }],
    create_event: [{ calendar: "Aiko", title: "Follow up with five clients", date: TODAY, time: "10:00-11:30", private: true, invite: [] }, { status: "created" }],
  },
  newHome: { post_message: [{ channel: "sales", text: "Winter Orange Park Residence is still open. Does it suit one of your clients?", home: NEW_HOME }, { status: "posted" }] },
  ad: {
    start_listing: [
      { id: NEW_HOME, photos: PHOTOS },
      { status: "draft", from_our_data: ["layout", "rent", "station", "pets", "available_from"], missing: ["what_stays", "washing_machine", "viewings_from"] },
    ],
    write_ad: [
      { id: NEW_HOME, what_stays: "everything but the computer screen", washing_machine: true, viewings_from: "2027-01-16", languages: ["en", "ja"] },
      { status: "draft", missing: [] },
    ],
    publish_ad: [{ id: NEW_HOME, photos: PHOTOS, languages: ["en", "ja"] }, { status: "online" }],
  },
  update: {
    // The page as it was: the old rent, what moving in cost with it, and no pets.
    read_ad: [{ id: CHEAPER_HOME }, { id: CHEAPER_HOME, layout: "2LDK", station: "Asaka", walk_minutes: 7, rent: 114_000, move_in_cost: 454_900, pets: "none" }],
    write_ad: [
      { id: CHEAPER_HOME, changed: ["pets"], languages: ["en", "ja"] },
      { status: "draft", new_sentences: 1 },
    ],
    update_ad: [{ id: CHEAPER_HOME, rent: 106_000, move_in_cost: 426_100, pets: "small dog or cat", languages: ["en", "ja"] }, { status: "online" }],
  },
  guide: {
    draft_guide: [
      { topic: "How much room a budget pays for", averages: stories.guide?.[0].averages, languages: ["en", "ja"] },
      { status: "draft", online: false },
    ],
    send_to_editor: [
      { drafts: ["guide"], check_facts_by: "2027-07-06" },
      { status: "sent", online: false },
    ],
  },
  weekly: {
    // The guide as it was when someone last checked its facts.
    read_guide: [{ id: "first-year" }, { id: "first-year", facts_checked: "2026-06-30", layout: "1K", furnished_costs_more: 16_000 }],
    draft_guide: [
      { id: "first-year", changed: { furnished_costs_more: 19_700 }, as_of: TODAY, languages: ["en", "ja"] },
      { status: "draft", online: false },
    ],
    draft_email: [
      { guides: ["first-costs", "quiet-streets", "first-year"], languages: ["en", "ja"] },
      { status: "draft", sent: false },
    ],
    send_to_editor: [{ drafts: ["email", "guide"] }, { status: "sent", online: false }],
  },
  fourHomes: {
    draft_email: [
      { homes: stories.fourHomes?.[0].homes.map(({ id }) => id), contact: "Aiko", languages: ["en", "ja"] },
      { status: "draft", sent: false },
    ],
    send_to_editor: [{ drafts: ["email"] }, { status: "sent", online: false }],
  },
  report: { send_report: [{ to: "managers", report: "sources", month: "2026-12" }, { status: "sent" }] },
});

/** What a tool did for one reply of a chat. It can be called more than once. */
export function exchanges(id: SceneId, turn: number, tool: string, found: Found): readonly Call[] {
  const step: Step | undefined = found.stories[id]?.[turn];
  const real = step?.calls.filter(({ sent }) => sent.name === tool) ?? [];
  const example = examples(found)[id]?.[tool];
  return real.length || !example ? real : [{ sent: { name: tool, arguments: example[0] }, received: example[1] }];
}
