import type { Source, Team } from "~/domain/agency/index.ts";
import type { Summary } from "~/domain/engine/index.ts";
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
    instructions: "Counts, never names. Give every number its date, and say the drawbacks too.",
    scheduled: "Mondays: guides that need a check",
  },
};

/**
 * The chats, in a setup that is complete. What our data answers in them is real: see features/staff/asks.ts. A manager reads and types the
 * same as the team, but says whose clients they mean.
 */
const scenes = ({ price, exact, day }: Format, manager: boolean, whose = manager ? "Aiko's" : "your"): Scene[] => [
  {
    id: "ad",
    name: "Put a new home online",
    turns: [
      {
        photos: {
          kitchen: "The kitchen and the dining table, with a glass door to the balcony",
          bedroom: "The bedroom, with a desk and a computer screen by the window",
          bath: "The bathroom, with a tub and a shower",
        },
        ask: `We have a new home to put online: Winter Orange Park Residence, the furnished one-bedroom on the second floor. ${manager ? "Ken" : "I"} took these photos. Please start the listing with what our data says, and ask me for anything that's missing.`,
        calls: [
          ["get_listing", "Read the home's data", "homes"],
          ["check_homes", "Looked up whether we may advertise it", "network"],
          ["start_listing", "Started the listing with the photos", "site"],
        ],
        say: "I started the listing with the photos, the rent, the station and the rule on pets, and we may advertise this home. Our data doesn't answer three questions:",
        shows: [
          { title: "Does everything in the photos stay?", note: "We only know that it is furnished", sign: "look" },
          { title: "Is there a washing machine?", note: "None in the photos", sign: "look" },
          { title: "When can people view it?", note: "It is free from 15 February", sign: "look" },
        ],
      },
      {
        ask: "Everything but the computer screen. Yes, next to the bathroom. And from 16 January.",
        calls: [["write_ad", "Wrote the text in English and Japanese", "site"]],
        say: "Thank you, that was all I needed. This is the English text. The Japanese one has the same facts:",
        draft: {
          to: "The listing in English",
          lang: "en",
          text: "A furnished one-bedroom with an eat-in kitchen and a balcony, built in 2024, five minutes on foot from Fuchu Station. It comes with a washing machine. A small dog or a cat is welcome. Viewings from 16 January.",
        },
      },
      {
        ask: "Good. Start with the photo of the kitchen, and put it online.",
        say: "It is ready. The photo of the bedroom shows the screen, so the line under it says that it doesn't stay.",
        approve: {
          tool: "publish_ad",
          system: "site",
          title: "Publish this listing on our website?",
          makes: { title: "Winter Orange Park Residence", note: "Three photos, the kitchen first, with the text in English and Japanese" },
          what: "Published the listing",
          done: "The listing is online, in English and Japanese.",
        },
      },
    ],
  },
  {
    id: "update",
    name: "Update a listing",
    turns: [
      {
        ask: `The owner of TR-2440, a two-bedroom at Blue Heron Place, lowered the rent to ${price(106_000)}. Our data has the new rent, but the listing on our website doesn't yet. What do we have to change there?`,
        calls: [
          ["get_listing", "Read the home's data", "homes"],
          ["check_homes", "Looked up whether it is still open", "network"],
          ["read_ad", "Read the listing on our website", "site"],
        ],
        say: "The home is still open. Three things on the page differ from our data. The first two come from the new rent, but is the one on pets right?",
        shows: [
          { title: "Rent", note: `Page: ${price(114_000)}. Our data: ${price(106_000)}`, sign: "homes" },
          { title: "Move-in cost", note: `Page: ${price(454_900)}. Our data: ${price(426_100)}`, sign: "homes" },
          { title: "Pets", note: "Page: none. Our data: small dog or cat", sign: "look" },
        ],
      },
      {
        ask: "Yes, the owner agreed to pets last week. What will the new text say?",
        calls: [["write_ad", "Changed the text in English and Japanese", "site"]],
        say: "The rent isn't part of the text, so only the last sentence is new:",
        draft: {
          to: "The listing in English",
          lang: "en",
          text: "A two-bedroom on the top floor with a balcony and a walk-in closet, seven minutes on foot from Asaka Station. A small dog or a cat is welcome.",
        },
      },
      {
        ask: "Good. Update the page.",
        say: "This changes the page in both languages. The photos stay as they are.",
        approve: {
          tool: "update_ad",
          system: "site",
          title: "Update this listing on our website?",
          makes: { title: "Blue Heron Place", note: `Rent ${price(106_000)}, move-in cost ${price(426_100)}, a small dog or cat allowed` },
          what: "Updated the listing",
          done: "The page now says the same as our data, in English and Japanese.",
        },
      },
    ],
  },
  {
    id: "client",
    name: "Get ready for a client",
    turns: [
      {
        ask: manager
          ? "Aiko has a new client, Emma, who wants the following. Which homes should Aiko suggest when she writes back today?"
          : "I have a new client, Emma, who wants the following. Which homes should I suggest when I write back today?",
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
        ask: manager
          ? "I'm planning the day with Aiko. Which of her clients are waiting for an answer, and who else should she get back to?"
          : "I'm planning my day. Which of my clients are waiting for an answer, and who else should I get back to?",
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
        ask: `Our Listings team just put a new home online: Winter Orange Park Residence, a furnished one-bedroom near Fuchu Station. Which of ${manager ? "Aiko's" : "my"} clients would it suit?`,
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
    id: "guide",
    name: "Write the next guide",
    turns: [
      {
        ask: "I'm planning the next guide for our website. It should answer a question that many people have, with real numbers. What do most of them search for, and how much room does that budget get them in different wards?",
        calls: [
          ["most_wanted", "Looked up what people want most", "figures"],
          ["average_rents", "Worked out averages for six wards", "homes"],
        ],
        say: `Most often, one bedroom within 30 minutes of Shinjuku for up to ${price(150_000)}: 96 people last month. Homes at around that price, ${price(135_000)} to ${price(165_000)}, average 26 m² in Shibuya and 67 m² in Nerima. I left out Minato, as three homes are too few for an average:`,
        shows: "sizes",
      },
      {
        ask: "Write the opening, and be open about what else they have to pay.",
        calls: [["draft_guide", "Drafted the guide", "site"]],
        say: "It is in English and Japanese. It starts with the numbers, and says how many homes are behind them:",
        draft: {
          to: "The guide's first lines",
          lang: "en",
          text: `For around ${price(150_000)} a month you get about 26 m² in Shibuya, or 67 m² in Nerima. Plan for the move too: it costs about ${price(580_000)} to ${price(670_000)}, including the first month. These are averages of 46 homes at ${price(135_000)} to ${price(165_000)} a month, as of 7 January 2027.`,
        },
      },
      {
        ask: "Good. Give it a title, and get it checked.",
        say: "Rents change, so the numbers need another check by July.",
        draft: { to: "Title", lang: "en", text: `How much room you get for around ${price(150_000)}, from Shibuya to Nerima` },
        approve: {
          tool: "send_to_editor",
          system: "messages",
          title: "Send the guide to the editor?",
          makes: { title: "The guide, in English and Japanese", note: "Team message to the editor, with 6 July as the day to check its numbers again" },
          what: "Sent the guide",
          done: "The editor has it. It goes online only after their yes.",
        },
      },
    ],
  },
  {
    id: "weekly",
    name: "Fill the weekly email",
    turns: [
      {
        ask: "I'm putting together next week's email to our readers, and it has room for three guides. Which ones should go in, and is what they say still right?",
        calls: [["compare_guides", "Compared our guides", "figures"]],
        say: "These three, as readers haven't had them for a month or more. The last one is due for a check:",
        shows: [
          { title: "What you pay before you get the keys, fee by fee", note: `Last sent ${day("2026-10-12")}` },
          { title: "Quiet streets near busy stations, and how to spot them", note: "Never sent" },
          { title: "Furnished for the first year: is it worth it?", note: `Last checked ${day("2026-06-30")}`, sign: "look" },
        ],
      },
      {
        ask: "Check that one against our data. And what would be a good subject line?",
        calls: [
          ["read_guide", "Read the guide on our website", "site"],
          ["average_rents", "Worked out today's averages", "homes"],
        ],
        say: "Its number is out of date. These are averages for a 1K, one room and a kitchen, in Tokyo's 23 wards:",
        shows: [
          { title: "The guide", note: `Furnished costs ${exact(16_000)} more a month`, sign: "look" },
          { title: "Our data", note: `${exact(19_700)} more: ${exact(117_900)} instead of ${exact(98_200)}`, sign: "homes" },
        ],
        draft: { to: "Subject line", lang: "en", text: `Is a furnished home worth ${exact(236_400)} a year?` },
      },
      {
        ask: "Good. Correct the guide, and show me the email.",
        calls: [
          ["draft_guide", "Drafted the correction", "site"],
          ["draft_email", "Drafted the email", "email"],
        ],
        say: "Both are drafts, in English and Japanese. This is the email:",
        mail: {
          subject: `Is a furnished home worth ${exact(236_400)} a year?`,
          heading: "Three guides for your move",
          guides: [
            {
              cover: "costs",
              topics: "Rent, Costs",
              title: "What you pay before you get the keys, fee by fee",
              text: `A 1K at ${exact(98_200)} a month takes about ${exact(431_000)} to move into. Which part you may get back, and which you never do.`,
            },
            {
              cover: "quiet",
              topics: "Area",
              title: "Quiet streets near busy stations, and how to spot them",
              text: "One street behind the main road can be a different world. What to look for on the map, and why to come back after dark.",
            },
            {
              cover: "furnished",
              topics: "Rent, Market",
              title: "Furnished for the first year: is it worth it?",
              text: `A furnished 1K costs ${exact(19_700)} more a month. When that beats buying your own furniture, and when it doesn't.`,
            },
          ],
          small: "Averages of our homes in Tokyo's 23 wards, as of 7 January 2027. You get this because you signed up, and can unsubscribe at any time.",
        },
        approve: {
          tool: "send_to_editor",
          system: "messages",
          title: "Send both drafts to the editor?",
          makes: { title: "The weekly email and the corrected guide", note: "Team message to the editor, in English and Japanese" },
          what: "Sent the drafts",
          done: "The editor has both. After their yes, the email goes only to readers who signed up.",
        },
      },
    ],
  },
  {
    id: "fourHomes",
    name: "Email four homes",
    turns: [
      {
        ask: "I'm planning an email that shows four new homes to our readers. What are most of them looking for, and which homes may we advertise?",
        calls: [
          ["most_wanted", "Looked up what people want most", "figures"],
          ["search_listings", "Found the newest homes for it", "homes"],
          ["check_homes", "Looked up which may be advertised", "network"],
        ],
        say: `Most look for one bedroom within 30 minutes of Shinjuku, up to ${price(150_000)}. These four are new, still open, and may be advertised. I left out Mossy Step Heights: it is another agency's home, and they allow no ads by others.`,
        shows: "homes",
      },
      {
        ask: "What should the email be open about?",
        calls: [["compare_listings", "Compared the four homes", "homes"]],
        say: "Each has something that readers should know before they come to see it:",
        shows: [
          { title: "Pocket Watch Residence", note: "From 1977, older earthquake standard", sign: "look" },
          { title: "Long Shadow Park Residence", note: "11 minutes on foot from the station", sign: "look" },
          { title: "Round Window Park Residence", note: `Ground floor, ${price(795_300)} to move in`, sign: "look" },
          { title: "Steady Anchor Rooms", note: "From 1972, older earthquake standard", sign: "look" },
        ],
      },
      {
        ask: "Good. Write it that way, with Aiko as the person to ask.",
        calls: [["draft_email", "Drafted the email", "email"]],
        say: "The draft is in English and Japanese. The plans and facts come from our data:",
        mail: {
          subject: `Four homes within 30 minutes of Shinjuku, from ${price(115_000)}`,
          heading: "Four one-bedroom homes for rent",
          homes: [
            "Furnished, on the 4th of 5 floors. The building is from 1977, by the older earthquake standard.",
            "A corner home that faces south. The walk to the station is the longest of the four.",
            "Three minutes from the station, and a small dog is welcome. It is on the ground floor and has two months of key money.",
            "The lowest rent of the four. It is on the ground floor of a building from 1972, by the older earthquake standard.",
          ],
          contact: "Questions, or want to see one? Aiko from our Sales team answers.",
          small: "Rents and dates as of 7 January 2027. You get this because you signed up, and can unsubscribe at any time.",
        },
        approve: {
          tool: "send_to_editor",
          system: "messages",
          title: "Send the email to the editor?",
          makes: { title: "Email with four homes", note: "Team message to the editor, in English and Japanese" },
          what: "Sent the draft",
          done: "The editor has it. After their yes, and a last check that all four homes are still open, it goes only to readers who signed up.",
        },
      },
    ],
  },
  {
    id: "report",
    name: "See what brings clients",
    turns: [
      {
        ask: "I'm getting ready for a meeting with the other managers. Where did last month's inquiries come from, and which of them became contracts?",
        calls: [["compare_sources", "Counted inquiries and contracts", "figures"]],
        say: "Most inquiries come from listing sites. Those from friends and from our guides become contracts more often:",
        shows: "became",
      },
      { ask: "How many came to a viewing?", say: "The order is the same. More than half of those from friends and guides did:", shows: "viewed" },
      {
        ask: "The others should see this before we meet.",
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
    restart: "Restart the chat",
    mistakes: "AI can make mistakes.",
    loading: "Looking it up…",
    failed: "The data could not be loaded. Reload the page to try again.",
    away: (stop: string, minutes: string) => `${minutes} to ${stop}`,
    /** Over the bars, and in each of their rows. */
    became: "Inquiries that became contracts",
    viewed: "Inquiries that led to a viewing",
    of: (some: number, inquiries: number) => `${some} of ${inquiries}`,
    sizes: (from: string, to: string) => `Average size of homes at ${from} to ${to} a month`,
    homes: (n: number) => plural(n, "home"),
    /** An email that the AI drafted, and the facts of each home in it */
    subject: "Subject",
    facts: ({ walk_minutes, year_built, available_from, move_in_cost }: Summary, station: string, now: boolean): [name: string, fact: string][] => [
      ["Station", `${station}, ${walk_minutes} min on foot`],
      ["Built", `${year_built}`],
      ["Free", now ? "Now" : `From ${format.day(available_from)}`],
      ["To move in", format.exact(move_in_cost)],
    ],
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
