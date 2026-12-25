import type { GlyphName } from "~/features/staff/Glyph.tsx";
import type { Scene, System } from "~/features/staff/scenes.ts";
import type { Format } from "./format.ts";

const systems: Record<System, string> = {
  homes: "Homes",
  network: "Listing network",
  viewings: "Viewings and keys",
  applications: "Applications",
  email: "Email",
  calendar: "Calendar",
};

/** One client's story. The homes in it are the ones the search finds for EMMA in features/staff/emma.ts. */
const scenes = ({ price }: Format): Scene[] => [
  {
    day: "Monday",
    name: "Answer an inquiry",
    ask: "Find homes for Emma and draft a reply.",
    email: `I'm moving in March with my cat. A quiet one-bedroom within 35 minutes of Shibuya, up to ${price(200_000)}?`,
    calls: [
      ["get_message", "Read Emma's email", "email"],
      ["search_listings", "Searched the homes", "homes"],
      ["check_availability", "Looked up what is still free", "network"],
    ],
    say: "Seven homes fit. These three suit her best:",
    shows: "homes",
    letter: {
      to: "Reply to Emma",
      lang: "en",
      text: "Hi Emma, these three are quiet and allow cats. Clay Whistle Heights is free from 1 March, the others in January. Which would you like to see?",
    },
    approve: { tool: "send_email", system: "email", title: "Send this to Emma?", done: "Sent to Emma." },
  },
  {
    day: "Tuesday",
    name: "Plan the viewings",
    ask: "Emma wants to see all three on Saturday.",
    calls: [
      ["check_availability", "Looked up what is still free", "network"],
      ["find_free_times", "Checked your Saturday", "calendar"],
      ["get_key_instructions", "Looked up the keys", "viewings"],
    ],
    say: "Someone applied for Drifting Cloud Gardens this morning, so our ad should come down. The other two work on Saturday:",
    shows: [
      { at: "10:30", title: "Clay Whistle Heights", note: "Key box at the door" },
      { at: "12:15", title: "Lost Mitten Corner", note: "Leave a business card, borrow the key" },
      { title: "Drifting Cloud Gardens", note: "Taken", state: "gone" },
    ],
    letter: {
      to: "Request to the first management company, in Japanese",
      lang: "ja",
      text: "いつもお世話になっております。クレイホイッスルハイツの内見を、今週土曜日の10時30分にお願いできますでしょうか。",
    },
    approve: { tool: "request_viewings", system: "viewings", title: "Request both viewings?", done: "Both viewings are requested." },
  },
  {
    day: "Next week",
    name: "Check an application",
    ask: "Is Emma's application complete?",
    calls: [
      ["read_documents", "Read her documents", "applications"],
      ["get_requirements", "Compared them with the guarantor company's list", "applications"],
      ["draft_form", "Drafted the Japanese form", "applications"],
    ],
    say: "Almost. The Japanese form is drafted, and two things are open:",
    shows: [
      { title: "Passport" },
      { title: "Job offer" },
      { title: "Middle name", note: "In the passport, not on the form", state: "open" },
      { title: "Emergency contact in Japan", note: "Missing", state: "open" },
    ],
    letter: {
      to: "Message to Emma",
      lang: "en",
      text: "Hi Emma, almost done! Please add your middle name to the form, as in your passport, and tell us who in Japan we can call in an emergency.",
    },
    approve: { tool: "send_email", system: "email", title: "Send this to Emma?", done: "Sent to Emma. The guarantor company and the owner decide." },
  },
];

const points: { glyph: GlyphName; title: string; text: string }[] = [
  { glyph: "yes", title: "Nothing goes out without a yes", text: "The AI asks before every message. The agency's server checks what each person may do." },
  { glyph: "person", title: "People still decide", text: "By law, a licensed specialist explains the contract." },
  { glyph: "steps", title: "Start small", text: "Begin with the home search. Passports wait until the AI contract and privacy law are checked." },
];

/** The staff page: how a real estate agency could work from one chat app. It names no brand. Keep it short. */
export const staff = (format: Format) => ({
  heading: "From inquiry to application, all in one chat window",
  lead: "The AI looks things up and writes the drafts. Staff decide.",
  day: {
    label: "One client's story in a chat app",
    app: "Chat app",
    picture: "Illustration",
    newChat: "New chat",
    recents: "Recents",
    user: "Aiko",
    used: (n: number) => `Used ${n} tools`,
    real: "Real",
    loading: "Searching the homes…",
    failed: "The homes could not be loaded. Reload the page to try again.",
    away: (stop: string, minutes: string) => `${minutes} to ${stop}`,
    allow: "Allow once",
    deny: "Deny",
    denied: "Nothing was sent.",
    again: "Start again from Monday",
    agency: ["The agency's systems", "Through one MCP server"],
    readyMade: ["Email and calendar", "Ready-made connectors"],
    dashed: "Dashed: an idea, not built.",
    note: "An idea, with example people. No AI runs here, and only the home search is real.",
  },
  scenes: scenes(format),
  systems,
  points,
});
export type StaffWords = ReturnType<typeof staff>;
