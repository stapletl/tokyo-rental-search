// What each tool call in a chat sent and got back, for whoever opens it. What our data answers is real (desk.ts). The rest are examples, as
// nothing runs behind them, and they say the same as the words of the chat.
import { type Call, NEW_HOME, type Step } from "./asks.ts";
import type { Found } from "./desk.ts";
import type { SceneId } from "./scenes.ts";

const TODAY = "2027-01-07";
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
    get_last_ad: [{ id: NEW_HOME }, { id: NEW_HOME, layout: "1DK", station: "Fuchu", walk_minutes: 5, pets: "none" }],
    draft_ad: [
      { id: NEW_HOME, languages: ["en", "ja"] },
      { status: "draft", facts: { layout: "ok", year_built: "ok", furnished: "ok", walk_minutes: "ok", pets: "differs from the last ad" } },
    ],
    publish_ad: [{ id: NEW_HOME, languages: ["en", "ja"], pets: "small dog or cat" }, { status: "online" }],
  },
  guide: {
    draft_guide: [{ topic: "A dog and two bedrooms near Shibuya", languages: ["en", "ja"] }, { status: "draft" }],
    draft_newsletter: [{ from: "guide", max_words: 80 }, { status: "draft" }],
    send_to_editor: [{ drafts: ["guide", "newsletter"] }, { status: "sent", online: false }],
  },
  budget: { send_message: [{ to: "budget owners", attach: "proposal" }, { status: "sent" }] },
  newsletter: {
    draft_newsletter: [{ homes: stories.newsletter?.[0].homes.map(({ id }) => id), languages: ["en", "ja"] }, { status: "draft" }],
    send_to_editor: [{ drafts: ["newsletter"] }, { status: "sent", online: false }],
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
