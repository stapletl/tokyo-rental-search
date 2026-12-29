// What staff ask the agency's own data. Who may see what is decided here, never by the AI: see docs/privacy.md.
import { moveIn } from "../engine/geo.ts";
import type { Engine, Layout, Listing } from "../engine/index.ts";
import { fail } from "../engine/words.ts";
import { toolsFor } from "./tools.ts";
import type {
  Access,
  AgencyData,
  AgencyResults,
  AgencyTool,
  Averages,
  Checked,
  Client,
  ClientRecord,
  Count,
  Matched,
  MostWanted,
  Request,
  Source,
  Sources,
  Suited,
  ToDo,
} from "./types.ts";

export { toolsFor } from "./tools.ts";
export type * from "./types.ts";

/** Below this many people a count could point to one of them. The law gives no number: this one is ours. */
export const SMALLEST = 5;
/** Below this many homes an average says more about one of them than about the area. Our own number too. */
export const ENOUGH_HOMES = 5;
/** After this many days without a word, staff check in. */
const QUIET_DAYS = 7;
/** After this many days the facts of a guide are due for a check. */
export const CHECK_DAYS = 180;

/** Who is asking in the examples, on the staff page and on the command line. */
export const STAFF: Record<Access["team"], string> = { sales: "Aiko", listings: "Ken", marketing: "Maria", management: "Hiro" };

/** One look at someone's data, for the record that the agency keeps: who looked, with which tool, at whose request. Never what was in it. */
export interface Look {
  at: string;
  team: Access["team"];
  staff: string;
  tool: AgencyTool;
  requests: string[];
}
type Open = Request & { client: Client };

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
/** The counts of one column, without those that are too small. If what is hidden could be worked out from the total, the next smallest is hidden too. */
export function guarded(counts: number[]): Count[] {
  const hidden = new Set<number>();
  let sum = 0;
  for (const i of counts.map((_, i) => i).sort((a, b) => counts[a] - counts[b])) {
    if (counts[i] >= SMALLEST && (!hidden.size || sum >= SMALLEST)) break;
    hidden.add(i);
    sum += counts[i];
  }
  return counts.map((n, i) => (hidden.has(i) ? "too few to show" : n));
}
/** What our data has against a home that a reader should learn from the ad, and not at the door. */
function openly({ year_built, floor, home_type, features, nearby }: Listing): string[] {
  const without = (feature: string) => !features.includes(feature);
  const close = ([distance, what]: [number, string]) => (distance < 50 ? [`${distance} m from ${what}`] : []);
  return [
    ...(year_built < 1982 ? [`built in ${year_built}, by the older earthquake standard`] : []),
    ...(floor === 1 && home_type !== "house" ? ["on the ground floor"] : []),
    ...(floor > 3 && without("elevator") ? [`floor ${floor} without an elevator`] : []),
    ...(without("separate bath and toilet") ? ["bath and toilet in one room"] : []),
    ...(without("air conditioning") ? ["no air conditioning"] : []),
    ...(
      [
        [nearby.highway_m, "an expressway"],
        [nearby.main_road_m, "a main road"],
        [nearby.rail_m, "a railway"],
      ] as [number, string][]
    ).flatMap(close),
  ];
}
const average = (values: number[], step: number) => Math.round(values.reduce((sum, value) => sum + value, 0) / values.length / step) * step;
const URGENT: ToDo[] = ["answer", "confirm viewing", "ask about viewing", "check in"];

export type Agency = ReturnType<typeof createAgency>;

/** `seen` hears of every look at a client's data. */
export function createAgency(engine: Engine, data: AgencyData, seen: (look: Look) => void = () => {}) {
  const { today, month, requests, network } = data;
  const inMonth = requests.filter(({ received }) => received.startsWith(month));
  const open = requests.filter((request): request is Open => !!request.client);
  /** Everyone who looks after clients. */
  const staff = [...new Set(open.map(({ client }) => client.staff))];
  const home = (id: unknown) => engine.home(String(id).toUpperCase().trim()) ?? fail(`No home "${id}". IDs look like TR-1001 and come from search_listings.`);

  function toDo({ stage, last_contact, viewing_on }: Client): ToDo | null {
    if (stage === "new") return "answer";
    if (stage === "viewed") return "ask about viewing";
    if (viewing_on) return daysBetween(today, viewing_on) <= 1 ? "confirm viewing" : null;
    return stage === "answered" && daysBetween(last_contact, today) >= QUIET_DAYS ? "check in" : null;
  }

  /** How a home does for a client: null if it breaks a filter. */
  function suits({ id, client: { name, reply_in, looking_for } }: Open, homeId: string): Suited | null {
    const { hits, fits, dest } = engine.match(looking_for, true);
    const found = hits.find((hit) => hit.id === homeId);
    if (!found) return null;
    const fit = fits?.get(homeId);
    return {
      id,
      name,
      reply_in,
      ...(looking_for.max_monthly ? { under_budget: looking_for.max_monthly - engine.monthly(found) } : {}),
      ...(dest ? { commute: { to: dest, minutes: engine.trip(found, dest).minutes } } : {}),
      ...(fit === undefined ? {} : { fit }),
    };
  }

  // Each tool names what it returns, field by field. A new field in the data stays inside until someone adds it here.
  type Run<T extends AgencyTool> = (args: Record<string, unknown>, mine: Open[], look: (requests: string[]) => void) => AgencyResults[T];
  const run: { [T in AgencyTool]: Run<T> } = {
    list_follow_ups({ limit = 8 }, mine, look) {
      const due = mine
        .flatMap(({ id, client }) => {
          const what = toDo(client);
          return what ? [{ id, client, what, days: daysBetween(client.last_contact, today) }] : [];
        })
        .sort((a, b) => URGENT.indexOf(a.what) - URGENT.indexOf(b.what) || b.days - a.days || a.id.localeCompare(b.id));
      const shown = due.slice(0, Math.min(20, limit as number));
      look(shown.map(({ id }) => id));
      return {
        today,
        to_do: due.length,
        clients: shown.map(({ id, client: { name, reply_in, viewing_on }, what, days }) => ({ id, name, reply_in, to_do: what, days, ...(viewing_on ? { viewing_on } : {}) })),
      };
    },

    get_client({ client: asked }, mine, look): ClientRecord {
      const key = String(asked).trim().toLowerCase();
      // The same answer for a colleague's client as for nobody, so that asking gives nothing away.
      const { id, received, client } = mine.find((request) => [request.id, request.client.name].some((x) => x.toLowerCase() === key)) ?? fail(`No client "${asked}" there.`);
      look([id]);
      const { name, reply_in, stage, last_contact, viewing_on, said, looking_for, no_filter_for, agreed_to_news } = client;
      return {
        id,
        name,
        received,
        reply_in,
        stage,
        last_contact,
        ...(viewing_on ? { viewing_on } : {}),
        ...(said ? { said } : {}),
        looking_for,
        ...(no_filter_for ? { no_filter_for } : {}),
        may_hear_about_new_homes: !!agreed_to_news,
      };
    },

    match_clients({ home: asked }, mine, look): Matched {
      const { id, building } = home(asked);
      const fitting = open.flatMap((request) => {
        const suited = suits(request, id);
        return suited ? [{ request, suited }] : [];
      });
      const own = fitting.filter(({ request }) => mine.includes(request));
      const agreed = own.filter(({ request }) => request.client.agreed_to_news);
      look(agreed.map(({ request }) => request.id));
      return {
        home: id,
        building,
        clients: agreed
          .map(({ suited }) => suited)
          .sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0) || (a.commute?.minutes ?? 99) - (b.commute?.minutes ?? 99) || a.id.localeCompare(b.id)),
        not_agreed: own.length - agreed.length,
        with_colleagues: fitting.length - own.length,
      };
    },

    check_homes({ ids }): Checked {
      const asked = ids as unknown[];
      if (!asked.length || asked.length > 10) fail('"ids" needs 1 to 10 homes.');
      return {
        checked: today,
        homes: asked.map((each) => {
          const found = home(each);
          const { id, building } = found;
          const free = !network.applied_for.includes(id);
          return { id, building, status: free ? "open" : "applied for", may_advertise: free && !network.no_ads.includes(id), ad_should_say: openly(found) };
        }),
      };
    },

    average_rents({ areas, layouts, around_monthly: around, furnished }): Averages {
      const places = areas as string[];
      const kinds = layouts as Layout[] | undefined;
      if (!places.length || places.length > 10) fail('"areas" needs 1 to 10 places.');
      if (!kinds?.length && !around) fail('Give "layouts" or "around_monthly" too: an average of studios and family homes says little.');
      const between = around ? ([Math.round((around as number) * 0.9), Math.round((around as number) * 1.1)] as [number, number]) : undefined;
      const groups = places.flatMap((area) =>
        (kinds?.length ? kinds : [undefined]).map((kind) => {
          const { hits, args } = engine.match({
            areas: [area],
            ...(kind ? { layouts: [kind] } : {}),
            ...(between ? { min_monthly: between[0], max_monthly: between[1] } : {}),
            ...(furnished === undefined ? {} : { furnished: furnished as boolean }),
          });
          return { among: { area, ...(args.layouts ? { layout: args.layouts[0] as Layout } : {}), homes: hits.length }, hits };
        }),
      );
      return {
        as_of: today,
        ...(between ? { monthly_between: between } : {}),
        averages: groups
          .filter(({ hits }) => hits.length >= ENOUGH_HOMES)
          .map(({ among, hits }) => ({
            ...among,
            monthly_total: average(hits.map(engine.monthly), 100),
            size_m2: average(
              hits.map((home) => home.size_m2),
              1,
            ),
            move_in_cost: average(
              hits.map((home) => moveIn(home).total),
              1000,
            ),
          })),
        too_few_homes: groups.filter(({ hits }) => hits.length < ENOUGH_HOMES).map(({ among }) => among),
      };
    },

    most_wanted({ homes_at_least = 0, homes_at_most = Number.POSITIVE_INFINITY, limit = 5 }): MostWanted {
      const enough = data.searches.filter(({ people }) => people >= SMALLEST);
      return {
        month,
        searches: enough
          .map(({ looking_for, people }) => ({ looking_for, people, homes_that_match: engine.match(looking_for).passed }))
          .filter(({ homes_that_match: n }) => n >= (homes_at_least as number) && n <= (homes_at_most as number))
          .sort((a, b) => b.people - a.people)
          .slice(0, Math.min(10, limit as number)),
        smaller_groups_left_out: data.searches.length - enough.length,
      };
    },

    compare_guides() {
      const asked = data.guides.map(({ id }) => inMonth.filter(({ guide }) => guide === id).length);
      const inquiries = guarded(asked);
      const order = data.guides.map((_, i) => i).sort((a, b) => asked[b] - asked[a]);
      return { month, guides: order.map((i) => ({ ...data.guides[i], check_facts: daysBetween(data.guides[i].facts_checked, today) >= CHECK_DAYS, inquiries: inquiries[i] })) };
    },

    compare_sources() {
      const names = Object.keys(data.costs) as Source[];
      const column = (counts: (request: Request) => boolean) => guarded(names.map((source) => inMonth.filter((request) => request.source === source && counts(request)).length));
      const inquiries = column(() => true);
      const viewings = column(({ reached }) => reached !== "inquiry");
      const contracts = column(({ reached }) => reached === "contract");
      const row = (source: Source, i: number) => {
        const cost = data.costs[source];
        const signed = contracts[i];
        return { cost, inquiries: inquiries[i], viewings: viewings[i], contracts: signed, cost_per_contract: typeof signed === "number" ? Math.round(cost / signed) : null };
      };
      return { month, sources: Object.fromEntries(names.map((source, i) => [source, row(source, i)])) as Sources["sources"] };
    },
  };

  /** The arguments that a tool knows, each of the right kind. */
  function check(name: AgencyTool, access: Access, raw: Record<string, unknown> = {}) {
    // A tool of another team is as unknown as one that doesn't exist.
    const { inputSchema } = toolsFor(access.team).find((tool) => tool.name === name) ?? fail(`Unknown tool "${name}".`);
    const { properties, required = [] } = inputSchema;
    const args = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== null && value !== undefined));
    for (const [key, value] of Object.entries(args)) {
      const { type } = Object.hasOwn(properties, key) ? properties[key] : fail(`Unknown argument "${key}". Choose from: ${Object.keys(properties).join(", ") || "none"}.`);
      const right = type === "array" ? Array.isArray(value) : type === "integer" ? Number.isInteger(value) && (value as number) >= 0 : typeof value === type;
      if (!right) fail(`"${key}" must be ${type === "array" ? "a list" : type === "integer" ? "a whole number" : `a ${type}`}.`);
    }
    for (const key of required) if (!(key in args)) fail(`"${key}" is required.`);
    return args;
  }

  return {
    staff,
    /** Runs a tool for someone. Throws an error with a message the model can act on. */
    call<T extends AgencyTool>(name: T, access: Access, raw?: Record<string, unknown>): AgencyResults[T] {
      const args = check(name, access, raw);
      // Sales can't say whose clients they mean, so it is always their own.
      const whose = access.team === "sales" ? access.staff : args.staff;
      if (whose && !staff.includes(whose as string)) fail(`"${whose}" has no clients. Choose from: ${staff.join(", ")}.`);
      const mine = open.filter(({ client }) => client.staff === whose);
      const look = (requests: string[]) => requests.length && seen({ at: new Date().toISOString(), team: access.team, staff: access.staff, tool: name, requests });
      return run[name](args, mine, look);
    },
  };
}
