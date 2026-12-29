// The tools for staff, and which team has which. Read by the model on every request, so keep them short.
import type { AgencyTool, Team } from "./types.ts";

interface Schema {
  type: "object";
  additionalProperties: false;
  required?: string[];
  properties: Record<string, { type: string; description: string; items?: { type: string } }>;
}
export interface AgencyToolText {
  name: AgencyTool;
  description: string;
  inputSchema: Schema;
}

const schema = (properties: Schema["properties"], required?: string[]): Schema => ({ type: "object", additionalProperties: false, ...(required ? { required } : {}), properties });
const int = (description: string) => ({ type: "integer", description });
const list = (description: string) => ({ type: "array", items: { type: "string" }, description });
const text = (description: string) => ({ type: "string", description });

/** The tools for clients. Sales sees their own. Managers say whose they mean, so that nobody opens everyone's by asking for nothing. */
function forClients(manager: boolean): AgencyToolText[] {
  const own = manager ? "one member of staff's clients" : "your own clients";
  const clients = (properties: Schema["properties"], required: string[] = []) =>
    manager ? schema({ staff: text("Whose clients: the first name of the member of staff"), ...properties }, ["staff", ...required]) : schema(properties, required);
  return [
    {
      name: "list_follow_ups",
      description: `Which of ${own} need something today, the most urgent first: a first answer, a viewing to confirm, one to ask about, or a word after a week of silence.`,
      inputSchema: clients({ limit: int("Default 8, at most 20") }),
    },
    {
      name: "get_client",
      description: `The request of one of ${own}: what they look for as filters for search_listings, what matters to them, and what no filter covers, which is the first thing to ask about. Use it to help this client only.`,
      inputSchema: clients({ client: text("Their name or the number of the request, such as RQ-1001") }, ["client"]),
    },
    {
      name: "match_clients",
      description: `Which of ${own} a home suits, by what they asked for. Leaves out, as counts, those who did not agree to hear about new homes: don't try to find out who they are. Clients of colleagues are a count too.`,
      inputSchema: clients({ home: text("The home's ID") }, ["home"]),
    },
  ];
}

const FOR_ALL: AgencyToolText[] = [
  {
    name: "check_homes",
    description:
      "Whether homes are still open today, whether they may be advertised, and what an ad should say openly, such as an older earthquake standard. Check before offering or advertising one: by law no ad may show a home that is gone, and other agencies' homes need their permission.",
    inputSchema: schema({ ids: list("Up to 10 homes") }, ["ids"]),
  },
  {
    name: "average_rents",
    description:
      "Average rent with management fee, size and move-in cost of our homes, by area and layout, with how many homes are behind each. Use it for every average: don't work one out from a search. Fewer than 5 homes give none. When you quote one, give its date.",
    inputSchema: schema(
      {
        areas: list("1 to 10 regions, wards or cities, as in search_listings"),
        layouts: list("One average for each: 1R, 1K, 1DK, 1LDK, 2LDK, 3LDK, 4LDK"),
        around_monthly: int("Only homes within 10% of this monthly cost, to see how much room it pays for"),
        furnished: { type: "boolean", description: "Only furnished homes, or only unfurnished ones" },
      },
      ["areas"],
    ),
  },
  {
    name: "most_wanted",
    description: "What visitors searched for most last month, and how many homes match it now. Counts of people only. Groups of fewer than 5 are left out.",
    inputSchema: schema({
      homes_at_least: int("Only searches with this many homes or more"),
      homes_at_most: int("Only searches with this many homes or fewer. 0 finds what nobody could find"),
      limit: int("Default 5, at most 10"),
    }),
  },
  {
    name: "compare_guides",
    description:
      "Each guide on the website: its topics, visits and inquiries last month, when the weekly email last had it, and whether its facts are due for a check. Counts that could point to a person are not given.",
    inputSchema: schema({}),
  },
  {
    name: "compare_sources",
    description: "Where last month's inquiries came from: cost in yen, inquiries, viewings, contracts, and cost per contract. Counts that could point to a person are not given.",
    inputSchema: schema({}),
  },
];

/** Clients are for Sales, and for managers who supervise them. The other teams get counts, which name nobody. */
const MAY: Record<Team, AgencyTool[]> = {
  sales: ["list_follow_ups", "get_client", "match_clients", "check_homes"],
  listings: ["check_homes"],
  marketing: ["check_homes", "average_rents", "most_wanted", "compare_guides", "compare_sources"],
  management: ["list_follow_ups", "get_client", "match_clients", "check_homes", "average_rents", "most_wanted", "compare_guides", "compare_sources"],
};

export const toolsFor = (team: Team): AgencyToolText[] => [...forClients(team === "management"), ...FOR_ALL].filter(({ name }) => MAY[team].includes(name));
