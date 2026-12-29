import type { Source, Team } from "~/domain/agency/index.ts";
import type { GlyphName } from "~/features/staff/Glyph.tsx";
import type { Scene, System } from "~/features/staff/scenes.ts";
import { type Format, plural } from "./format.ts";

const systems: Record<System, string> = {
  homes: "Homes",
  network: "Listing network",
  requests: "Requests",
  contracts: "Contracts",
  site: "Website and guides",
  figures: "Figures, no names",
  calendar: "Calendar",
  email: "Email",
  messages: "Team messages",
};
const sources: Record<Source, string> = { friends: "Recommended by a friend", guides: "Our guides", listingSites: "Listing sites", ads: "Ads" };

/** Each project with the team it belongs to, who of them has an account here, and what stands beside its chats. */
const teams: Record<Team, { name: string; user: string; about: string; instructions: string; scheduled: string }> = {
  management: {
    name: "Management",
    user: "Hiro",
    about: "How the agency is doing, in numbers.",
    instructions: "Numbers first, then what they mean.",
    scheduled: "On the 1st: what brings clients",
  },
  sales: {
    name: "Sales",
    user: "Aiko",
    about: "Find homes for clients, and leave nobody waiting.",
    instructions: "Prepare the work. People write to clients.",
    scheduled: "Weekdays at 9:00: who needs a follow-up",
  },
  listings: {
    name: "Listings",
    user: "Ken",
    about: "Get homes online, with every fact checked.",
    instructions: "Check each fact against our data.",
    scheduled: "Every night: ads for homes that are gone",
  },
  marketing: {
    name: "Marketing",
    user: "Maria",
    about: "Learn what people look for, and show them what we have.",
    instructions: "Use counts. Never look for names.",
    scheduled: "Mondays: what people can't find",
  },
};

/**
 * The chats, in a setup that is complete. What our data answers in them is real: see features/staff/asks.ts. A manager reads and types the
 * same as the team, but says whose clients they mean.
 */
const scenes = ({ price, count }: Format, manager: boolean, whose = manager ? "Aiko's" : "your"): Scene[] => [
  {
    id: "client",
    name: "Get ready for a client",
    turns: [
      {
        ask: manager ? "Help Aiko get ready to write to Emma." : "Get me ready to write to Emma.",
        brief: {
          said: `A quiet one-bedroom for me and my cat, up to ${price(200_000)}, within 35 minutes of Shibuya, with a gym nearby`,
          wants: ["Cat allowed", "1 bedroom", `Up to ${price(200_000)}/month`, "35 min to Shibuya"],
          matters: ["Quiet", "Short commute"],
          open: ["a gym nearby"],
        },
        calls: [
          ["get_client", "Opened Emma's request", "requests"],
          ["search_listings", "Searched the homes", "homes"],
          ["check_homes", "Looked up what is still open", "network"],
        ],
        say: "Seven homes fit. These three suit her best, and are still open:",
        shows: "homes",
      },
      {
        ask: "What do they cost to move into?",
        calls: [["compare_listings", "Compared the three homes", "homes"]],
        say: "Drifting Cloud Gardens costs the most, although its rent is lower. It takes a deposit and key money, and Clay Whistle Heights takes neither.",
        shows: [
          { title: "Clay Whistle Heights", note: `${price(487_300)} to move in`, sign: "homes" },
          { title: "Drifting Cloud Gardens", note: `${price(528_900)} to move in`, sign: "homes" },
          { title: "Lost Mitten Corner", note: `${price(372_750)} to move in`, sign: "homes" },
        ],
      },
      {
        ask: "Is there time for viewings on Saturday?",
        calls: [["find_free_times", `Checked ${whose} Saturday`, "calendar"]],
        say: "Yes, from 10:00 to 13:00. For the reply to Emma:",
        draft: {
          to: "Notes",
          lang: "en",
          text: "Clay Whistle Heights is free from 1 March, the others in January. Ask what kind of gym she needs: we have no data on gyms.",
        },
        approve: {
          tool: "create_event",
          system: "calendar",
          title: "Create a calendar event for the viewings?",
          makes: { title: "Viewings with Emma", note: "Saturday 9 January, 10:00 to 13:00, Aiko's calendar" },
          what: "Created the event",
          done: "The time is blocked in Aiko's calendar. Emma hasn't been told: the reply to her comes from a person.",
        },
      },
    ],
  },
  {
    id: "followUps",
    name: "Follow up with clients",
    turns: [
      {
        ask: manager ? "Who should Aiko follow up with today?" : "Who should I follow up with today?",
        calls: [["list_follow_ups", `Looked through ${whose} clients`, "requests"]],
        say: "Five clients need something today. Lucas has waited longest for an answer:",
        shows: [
          { title: "Lucas", note: "Asked 3 days ago, no answer yet", sign: "look" },
          { title: "Emma", note: "Asked yesterday, no answer yet", sign: "look" },
          { title: "Haruka", note: "Viewing tomorrow, to confirm", sign: "calendar" },
          { title: "Grace", note: "Saw a home 2 days ago", sign: "requests" },
          { title: "Noah", note: "No word for 12 days", sign: "requests" },
        ],
      },
      {
        ask: "Start with Lucas. What do we have?",
        calls: [
          ["get_client", "Opened Lucas's request", "requests"],
          ["search_listings", "Searched the homes", "homes"],
          ["check_homes", "Looked up what is still open", "network"],
        ],
        say: "46 studios fit. These three are the best value, and still open:",
        shows: "homes",
        draft: { to: "Notes for the reply", lang: "en", text: "Ask about the move-in date: the request doesn't give one." },
      },
      {
        ask: "Find time for all five.",
        calls: [["find_free_times", `Checked ${whose} morning`, "calendar"]],
        say: "There is time from 10:00 to 11:30.",
        approve: {
          tool: "create_event",
          system: "calendar",
          title: "Create a calendar event for the follow-ups?",
          makes: { title: "Follow up with five clients", note: "Today, 10:00 to 11:30, Aiko's calendar" },
          what: "Created the event",
          done: "The time is blocked in Aiko's calendar. People make the calls and write the messages.",
        },
      },
    ],
  },
  {
    id: "newHome",
    name: "Match a new home",
    turns: [
      {
        ask: manager ? "Which of Aiko's clients would like Winter Orange Park Residence?" : "Who would like Winter Orange Park Residence?",
        calls: [
          ["get_listing", "Read the home's data", "homes"],
          ["check_homes", "Looked up whether it is still open", "network"],
          ["match_clients", `Compared it with what ${whose} clients want`, "requests"],
        ],
        say: "It is still open, and suits three clients who asked to hear about new homes:",
        shows: [
          { title: "Mateo", note: `${price(15_000)} under the limit, 34 min to Shinjuku`, sign: "person" },
          { title: "Yuki", note: `${price(5_000)} under the limit, 16 min to Chofu`, sign: "person" },
          { title: "Priya", note: `${price(25_000)} under the limit, 28 min to Tachikawa`, sign: "person" },
          { title: "One more", note: "Did not agree to hear about new homes", sign: "lock" },
        ],
      },
      {
        ask: "What should we tell them?",
        say: "People write the messages. This is worth a mention:",
        draft: { to: "Notes", lang: "en", text: "It is new and furnished, as Mateo asked. Yuki's cat is welcome. The home is free from 15 February." },
      },
      {
        ask: "Does it suit anyone else?",
        say: "Two clients of colleagues. The search says how many, not who.",
        approve: {
          tool: "post_message",
          system: "messages",
          title: "Post this in the team chat?",
          makes: { title: "To the Sales channel", note: "“Winter Orange Park Residence is still open. Does it suit one of your clients?”" },
          what: "Posted the message",
          done: "Colleagues can now check for themselves. The message names no clients.",
        },
      },
    ],
  },
  {
    id: "ad",
    name: "Put a new home online",
    turns: [
      {
        ask: "Write the ad for Winter Orange Park Residence.",
        calls: [
          ["get_listing", "Read the home's data", "homes"],
          ["get_last_ad", "Read the last ad for it", "site"],
          ["draft_ad", "Wrote it in English and Japanese", "site"],
        ],
        say: "Both texts are written, and each fact in them is checked against our data. One differs from the last ad:",
        shows: [{ title: "Layout, year and furniture" }, { title: "Walk to the station" }, { title: "Pets", note: "Our data: small dog or cat. Last ad: none", sign: "look" }],
      },
      {
        ask: "Show me the text.",
        say: "This is the English one. The Japanese one has the same facts:",
        draft: {
          to: "The ad in English",
          lang: "en",
          text: "A furnished one-bedroom with an eat-in kitchen, built in 2024, five minutes on foot from Fuchu Station. A small dog or a cat is welcome.",
        },
      },
      {
        ask: "Good. Put both online.",
        say: "Pets are what changes, so please look at that once more.",
        approve: {
          tool: "publish_ad",
          system: "site",
          title: "Publish both ads on our website?",
          makes: { title: "Winter Orange Park Residence", note: "English and Japanese, with a small dog or cat allowed" },
          what: "Published the ads",
          done: "Both ads are online, with the new line on pets.",
        },
      },
    ],
  },
  {
    id: "guide",
    name: "Find the next guide",
    turns: [
      {
        ask: "What should our next guide be about?",
        calls: [
          ["most_wanted", "Looked up what people can't find", "figures"],
          ["search_listings", "Looked for what there is instead", "homes"],
        ],
        say: `Last month 41 people looked for two bedrooms that take a dog, up to ${price(300_000)}. In Shibuya they found nothing:`,
        shows: [
          { title: "In Shibuya", note: "No homes", sign: "look" },
          { title: "Up to 40 minutes away", note: "11 homes, 3 of them in Setagaya" },
        ],
      },
      {
        ask: "Write a draft.",
        calls: [["draft_guide", "Drafted the guide", "site"]],
        say: "It is in English and Japanese, and starts like this:",
        draft: {
          to: "The guide's first lines",
          lang: "en",
          text: "Two bedrooms in Shibuya, and a dog? That is hard to find. Up to 40 minutes away there is more to choose from. Start with Setagaya.",
        },
      },
      {
        ask: "Make a short version for the newsletter too.",
        calls: [["draft_newsletter", "Drafted the short version", "email"]],
        say: "Done, in 80 words. An editor should read both first.",
        approve: {
          tool: "send_to_editor",
          system: "messages",
          title: "Send both drafts to the editor?",
          makes: { title: "The guide and its short version", note: "Team message to the editor, in English and Japanese" },
          what: "Sent the drafts",
          done: "The editor has them. Nothing goes online before their yes.",
        },
      },
    ],
  },
  {
    id: "budget",
    name: "Plan the ad budget",
    turns: [
      {
        ask: "Where should next month's ad budget go?",
        calls: [["compare_sources", "Compared costs and contracts", "figures"]],
        say: "To our guides. Last month a contract from ads cost five times as much:",
        shows: "costs",
      },
      {
        ask: "Which guide works best?",
        calls: [["compare_guides", "Compared our guides", "figures"]],
        say: "The one about pets. It brought 24 of the 60 inquiries:",
        shows: [
          { title: "Renting with a cat or dog", note: `${count(1840)} visits, 24 inquiries`, sign: "figures" },
          { title: "What you pay when you move in", note: `${count(1520)} visits, 16 inquiries`, sign: "figures" },
          { title: "Homes without key money", note: `${count(960)} visits, 11 inquiries`, sign: "figures" },
          { title: "Two more guides", note: "Too few inquiries to show", sign: "lock" },
        ],
      },
      {
        ask: "Write it up as a proposal.",
        say: "A short one, with what we don't know yet:",
        draft: {
          to: "Proposal",
          lang: "en",
          text: `Move ${price(200_000)} from ads to guides, and write more about pets. Ads led to only six contracts, so we should look again after a month.`,
        },
        approve: {
          tool: "send_message",
          system: "messages",
          title: "Send this proposal?",
          makes: { title: "Next month's ad budget", note: "Team message to those who decide on it" },
          what: "Sent the proposal",
          done: "They have it. No budget has changed: that is for them to decide.",
        },
      },
    ],
  },
  {
    id: "newsletter",
    name: "Fill the newsletter",
    turns: [
      {
        ask: "Which homes should go in our next newsletter?",
        calls: [
          ["most_wanted", "Looked up what people want most", "figures"],
          ["search_listings", "Found the newest homes for it", "homes"],
          ["check_homes", "Looked up which may be advertised", "network"],
        ],
        say: `Most often people look for one bedroom within 30 minutes of Shinjuku, up to ${price(150_000)}. These are new, still open, and may be advertised:`,
        shows: "homes",
      },
      {
        ask: "Did you leave any out?",
        say: "One of the newest, as we may not advertise it:",
        shows: [{ title: "Mossy Step Heights", note: "Another agency's home, no ads by others", sign: "lock" }],
      },
      {
        ask: "Then write it with those three.",
        calls: [["draft_newsletter", "Drafted the newsletter", "email"]],
        say: "The draft is ready, in English and Japanese.",
        approve: {
          tool: "send_to_editor",
          system: "messages",
          title: "Send the newsletter to the editor?",
          makes: { title: "Newsletter draft with three homes", note: "Team message to the editor, in English and Japanese" },
          what: "Sent the draft",
          done: "The editor has it. After their yes, it goes only to readers who signed up.",
        },
      },
    ],
  },
  {
    id: "report",
    name: "See what brings clients",
    turns: [
      {
        ask: "Where did our clients come from last month?",
        calls: [["compare_sources", "Counted inquiries and contracts", "figures"]],
        say: "Most inquiries come from listing sites. Those from friends and from our guides become contracts more often:",
        shows: "became",
      },
      { ask: "How many came to a viewing?", say: "The order is the same. More than half of those from friends and guides did:", shows: "viewed" },
      {
        ask: "The other managers should see this.",
        say: "The report is ready. It has counts in it and no names.",
        approve: {
          tool: "send_report",
          system: "email",
          title: "Email this report?",
          makes: { title: "What brought clients in December", note: "To the other managers, with counts and no names" },
          what: "Sent the report",
          done: "The other managers have it.",
        },
      },
    ],
  },
];

const points: { glyph: GlyphName; title: string; text: string }[] = [
  { glyph: "person", title: "People talk to clients", text: "The AI prepares, staff write and call. By law, a licensed specialist explains the contract." },
  { glyph: "lock", title: "Everyone sees their part", text: "Sales sees its own clients, Marketing only counts. The agency's server decides that, not the AI." },
  { glyph: "steps", title: "Start small", text: "Begin with the home search. Passports and payslips stay out of it." },
];

/** The staff page: how the teams of a real estate agency could work from one chat app. It names no brand. Keep it short. */
export const staff = (format: Format) => ({
  heading: "One source of truth for every team",
  lead: "The AI looks things up and prepares the work. People talk to clients.",
  day: {
    label: "Four teams in one chat app",
    picture: "Illustration",
    /** The sidebar of the chat app, and what opens in its window */
    sidebar: "Sidebar",
    back: "Back",
    forward: "Forward",
    new: "New",
    search: "Search",
    searchFor: "Search chats and projects",
    nothing: (text: string) => `Nothing found for “${text}”`,
    teams: "Pinned",
    projects: "Projects",
    recents: "Recents",
    newIn: (project: string) => `New chat in ${project}`,
    instructions: "Instructions",
    context: "Context",
    scheduled: "Scheduled",
    /** The accounts to switch between */
    accounts: "Accounts",
    tip: "See what other roles see",
    switched: (user: string, team: string) => `You are now ${user}, ${team}`,
    share: "Share",
    copied: "Link to this page copied",
    notCopied: "The link could not be copied. Please copy it from the address bar.",
    used: (n: number) => `Used ${plural(n, "tool")}`,
    sent: "Request",
    received: "Response",
    send: (message: string) => `Send: ${message}`,
    ended: "This example ends here.",
    restart: "Restart",
    mistakes: "AI can make mistakes.",
    loading: "Looking it up…",
    failed: "The data could not be loaded. Reload the page to try again.",
    away: (stop: string, minutes: string) => `${minutes} to ${stop}`,
    /** Over the bars, and in each of their rows. */
    became: "Inquiries that became contracts",
    viewed: "Inquiries that led to a viewing",
    of: (some: number, inquiries: number) => `${some} of ${inquiries}`,
    costs: "Cost of one contract",
    contractsFor: (contracts: number, cost: string) => `${cost} for ${contracts}`,
    allow: "Allow once",
    deny: "Deny",
    denied: "OK, I won't.",
    agency: ["One source of truth", "The agency's own MCP server"],
    readyMade: ["Everyday tools", "Ready-made connectors"],
    closed: "No access",
    /** Beside what names clients: what Sales sees of it, and what managers do. */
    own: "Own clients",
    whose: "By colleague",
    note: "An illustration of a complete setup. The people, homes and numbers are examples.",
  },
  teams,
  scenes: (account: Team) => scenes(format, account === "management"),
  sources,
  systems,
  points,
});
export type StaffWords = ReturnType<typeof staff>;
