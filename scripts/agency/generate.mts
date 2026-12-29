// Writes data/agency.json: the requests, counts and network of an example agency. Nobody in it is real. Same seed, same data.
// The clients in the chats of the staff page are written by hand (CAST), and dice make the rest.
import { readFileSync, writeFileSync } from "node:fs";
import type { AgencyData, Client, Guide, Reached, Request, Source, Wanted } from "../../src/domain/agency/index.ts";
import { createEngine, type SearchArgs } from "../../src/domain/engine/index.ts";

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../data/${file}`, import.meta.url), "utf8"));
const listings: { id: string }[] = read("listings.json");
const engine = createEngine({ ...read("region.json"), listings });
const finds = (args: SearchArgs, id: string) => engine.match(args, true).hits.some((hit) => hit.id === id);

const TODAY = "2027-01-07";
const MONTH = "2026-12";
/** The home that the Listings chat puts online, and that Sales then asks about. */
const NEW_HOME = "TR-1444";
const STAFF = ["Aiko", "Daichi", "Mei"];

let seed = 20270107;
const roll = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}; // mulberry32
const chance = (p: number) => roll() < p;
const pick = <T,>(list: readonly T[]) => list[Math.floor(roll() * list.length)];
const between = (a: number, b: number) => a + Math.floor(roll() * (b - a + 1));
const shuffled = <T,>(list: readonly T[]) =>
  list
    .map((x) => [roll(), x] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, x]) => x);
const daysFrom = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);

/** December, by source: how many asked, viewed a home and signed. */
const DECEMBER: Record<Source, [inquiries: number, viewings: number, contracts: number]> = {
  friends: [30, 18, 9],
  guides: [60, 33, 12],
  listingSites: [120, 51, 12],
  ads: [75, 24, 6],
};
const costs: AgencyData["costs"] = { friends: 0, guides: 240_000, listingSites: 960_000, ads: 600_000 };
/** The weekly email on the staff page takes the three that it hasn't had for a month. The facts of the last one are due for a check. */
const guides: (Guide & { asked: number })[] = [
  {
    id: "cat-or-dog",
    title: "Renting with a cat or dog: what to ask before the viewing",
    topics: ["Rent", "Pets"],
    facts_checked: "2026-11-16",
    last_emailed: "2026-12-21",
    visits: 1840,
    asked: 24,
  },
  {
    id: "first-costs",
    title: "What you pay before you get the keys, fee by fee",
    topics: ["Rent", "Costs"],
    facts_checked: "2026-12-10",
    last_emailed: "2026-10-12",
    visits: 1520,
    asked: 16,
  },
  {
    id: "no-key-money",
    title: "No key money: where to find it, and what it can cost instead",
    topics: ["Rent", "Costs"],
    facts_checked: "2026-12-07",
    last_emailed: "2026-12-14",
    visits: 960,
    asked: 11,
  },
  {
    id: "quiet-streets",
    title: "Quiet streets near busy stations, and how to spot them",
    topics: ["Area"],
    facts_checked: "2026-12-18",
    last_emailed: null,
    visits: 610,
    asked: 6,
  },
  {
    id: "first-year",
    title: "Furnished for the first year: is it worth it?",
    topics: ["Rent", "Market"],
    facts_checked: "2026-06-30",
    last_emailed: "2026-09-28",
    visits: 280,
    asked: 3,
  },
];

type Cast = Omit<Client, "agreed_to_news"> & { received: string; source: Source; guide?: string; news: boolean };
const CAST: Cast[] = [
  {
    name: "Emma",
    staff: "Aiko",
    reply_in: "en",
    received: "2027-01-06",
    source: "guides",
    guide: "cat-or-dog",
    stage: "new",
    last_contact: "2027-01-06",
    news: true,
    said: "A quiet one-bedroom for me and my cat, up to ¥200,000, within 35 minutes of Shibuya, with a gym nearby",
    looking_for: { pet: "cat", min_bedrooms: 1, max_bedrooms: 1, max_monthly: 200_000, commute_to: "Shibuya", max_commute_minutes: 35, prefer: { quiet: 5, short_commute: 3 } },
    no_filter_for: ["a gym nearby"],
  },
  {
    name: "Lucas",
    staff: "Aiko",
    reply_in: "en",
    received: "2027-01-04",
    source: "listingSites",
    stage: "new",
    last_contact: "2027-01-04",
    news: false,
    said: "Studio close to Shinjuku, max ¥95,000 a month",
    looking_for: { max_bedrooms: 0, max_monthly: 95_000, commute_to: "Shinjuku", max_commute_minutes: 25 },
  },
  {
    name: "Haruka",
    staff: "Aiko",
    reply_in: "ja",
    received: "2026-12-21",
    source: "friends",
    stage: "viewing booked",
    last_contact: "2027-01-05",
    viewing_on: "2027-01-08",
    news: true,
    said: "世田谷区で2部屋以上、月22万円まで",
    looking_for: { areas: ["Setagaya"], min_bedrooms: 2, max_monthly: 220_000 },
  },
  {
    name: "Grace",
    staff: "Aiko",
    reply_in: "en",
    received: "2026-12-15",
    source: "guides",
    guide: "first-costs",
    stage: "viewed",
    last_contact: "2027-01-05",
    news: true,
    looking_for: { no_key_money: true, max_monthly: 130_000, commute_to: "Otemachi", max_commute_minutes: 35 },
  },
  {
    name: "Noah",
    staff: "Aiko",
    reply_in: "en",
    received: "2026-12-19",
    source: "ads",
    stage: "answered",
    last_contact: "2026-12-26",
    news: false,
    looking_for: { min_bedrooms: 2, max_monthly: 180_000, parking: true, areas: ["Yokohama"] },
  },
  // These would like the new home. Sofia did not agree to hear about new homes.
  {
    name: "Mateo",
    staff: "Aiko",
    reply_in: "en",
    received: "2026-12-28",
    source: "listingSites",
    stage: "answered",
    last_contact: "2027-01-05",
    news: true,
    looking_for: { furnished: true, max_monthly: 110_000, commute_to: "Shinjuku", max_commute_minutes: 40, prefer: { new: 5, short_walk: 4 } },
  },
  {
    name: "Yuki",
    staff: "Aiko",
    reply_in: "ja",
    received: "2026-12-17",
    source: "guides",
    guide: "cat-or-dog",
    stage: "answered",
    last_contact: "2027-01-04",
    news: true,
    looking_for: { pet: "cat", min_bedrooms: 1, max_monthly: 100_000, commute_to: "Chofu", max_commute_minutes: 20 },
  },
  {
    name: "Priya",
    staff: "Aiko",
    reply_in: "en",
    received: "2027-01-03",
    source: "listingSites",
    stage: "answered",
    last_contact: "2027-01-06",
    news: true,
    looking_for: { min_bedrooms: 1, max_monthly: 120_000, built_since: 2015, max_walk_minutes: 8, commute_to: "Tachikawa", max_commute_minutes: 30 },
  },
  {
    name: "Sofia",
    staff: "Aiko",
    reply_in: "en",
    received: "2026-12-29",
    source: "ads",
    stage: "answered",
    last_contact: "2027-01-06",
    news: false,
    looking_for: { pet: "dog", max_monthly: 105_000, commute_to: "Shinjuku", max_commute_minutes: 45, max_walk_minutes: 10, min_bedrooms: 1 },
  },
  {
    name: "Chloe",
    staff: "Daichi",
    reply_in: "en",
    received: "2026-12-22",
    source: "listingSites",
    stage: "answered",
    last_contact: "2027-01-05",
    news: true,
    looking_for: { furnished: true, min_bedrooms: 1, max_monthly: 130_000, commute_to: "Shibuya", max_commute_minutes: 40 },
  },
  {
    name: "Ren",
    staff: "Mei",
    reply_in: "ja",
    received: "2026-12-24",
    source: "listingSites",
    stage: "answered",
    last_contact: "2027-01-04",
    news: true,
    looking_for: { built_since: 2020, max_monthly: 100_000, commute_to: "Tachikawa", max_commute_minutes: 30, min_bedrooms: 1 },
  },
];
/** First names for everyone else. They say nothing about where someone is from, and nothing here goes by that. */
const NAMES =
  "Adam Aisha Akira Alice Amir Ana Anna Aoi Ben Bruno Camille Carlos Clara Daniel Elena Eva Fatima Felix Hana Hiroto Hugo Ingrid Isaac Ivy Jack James Jin Julia Kaito Karim Kenta Lars Laura Leila Leo Lina Liam Maya Marco Mika Mina Nadia Naoki Nina Nora Olga Omar Oscar Paula Peter Rosa Ryo Sam Sara Satoshi Theo Tomas Vera Yara Zoe".split(
    " ",
  );

/** What someone might look for, at a price that finds a few homes at least. */
function wish(): SearchArgs {
  const bedrooms = pick([0, 0, 1, 1, 1, 2, 2, 3]);
  const args: SearchArgs = {
    ...(bedrooms ? { min_bedrooms: bedrooms } : { max_bedrooms: 0 }),
    max_monthly: [90, 150, 210, 270][bedrooms] * 1000 + between(-3, 4) * 10_000,
    ...(chance(0.75)
      ? { commute_to: pick(["Shinjuku", "Shibuya", "Tokyo", "Otemachi", "Shinagawa", "Ikebukuro", "Yokohama"]), max_commute_minutes: between(5, 9) * 5 }
      : { areas: [pick(["Setagaya", "Meguro", "Nerima", "Koto", "Kawasaki", "Yokohama", "Saitama", "Suginami"])] }),
    ...(chance(0.18) ? { pet: pick(["cat", "dog"] as const) } : {}),
    ...(chance(0.12) ? { furnished: true } : {}),
    ...(chance(0.15) ? { no_key_money: true } : {}),
    ...(chance(0.15) ? { features: [pick(["elevator", "auto-lock", "balcony", "air conditioning"])] } : {}),
    ...(chance(0.35) ? { prefer: { [pick(["quiet", "cafes", "green", "spacious", "new"])]: 5, [pick(["short_walk", "cheap"])]: 3 } } : {}),
  };
  // Who would like the new home is decided above, by hand.
  return engine.match(args).passed >= 3 && !finds(args, NEW_HOME) ? args : wish();
}

/** For Aiko nothing more is due today than what her chat shows. */
function stageFor(staff: string, received: string): Pick<Client, "stage" | "last_contact" | "viewing_on"> {
  const recent = (days: number) => {
    const day = daysFrom(TODAY, -between(0, days));
    return day < received ? received : day;
  };
  const stage = pick(
    staff === "Aiko" ? (["answered", "answered", "viewing booked", "applying"] as const) : (["new", "answered", "answered", "viewing booked", "viewed", "applying"] as const),
  );
  if (stage === "new" && received < daysFrom(TODAY, -4)) return { stage: "answered", last_contact: recent(12) };
  return {
    stage,
    last_contact: stage === "new" ? received : recent(staff === "Aiko" ? 5 : 12),
    ...(stage === "viewing booked" ? { viewing_on: daysFrom(TODAY, between(3, 12)) } : {}),
  };
}
const reachedBy = (stage: Client["stage"]): Reached => (stage === "viewed" || stage === "applying" ? "viewing" : "inquiry");

type Made = Omit<Request, "id">;
const castAs = ({ received, source, guide, news, ...client }: Cast): Made => ({
  received,
  source,
  ...(guide ? { guide } : {}),
  reached: reachedBy(client.stage),
  client: { ...client, agreed_to_news: news ? received : null },
});
const names = shuffled(NAMES);
let turn = 0;
function someone(received: string): Client {
  // Aiko has more of the clients that are written by hand, so she gets fewer of these.
  const staff = ["Daichi", "Mei", "Aiko", "Daichi", "Mei"][turn++ % 5];
  const name = names.pop();
  if (!name) throw new Error("More clients than names");
  return { name, staff, reply_in: chance(0.45) ? "ja" : "en", ...stageFor(staff, received), looking_for: wish(), agreed_to_news: chance(0.6) ? received : null };
}

const requests: Made[] = [];
const guideOf = guides.flatMap(({ id, asked }) => Array(asked).fill(id) as string[]);
for (const [source, [inquiries, viewings, contracts]] of Object.entries(DECEMBER) as [Source, [number, number, number]][]) {
  const written = CAST.filter((cast) => cast.source === source && cast.received.startsWith(MONTH)).map(castAs);
  const left: Record<Reached, number> = { contract: contracts, viewing: viewings - contracts, inquiry: inquiries - viewings };
  const topics = [...guideOf];
  for (const { reached, guide } of written) {
    left[reached]--;
    if (guide) topics.splice(topics.indexOf(guide), 1);
  }
  const rest = shuffled((Object.keys(left) as Reached[]).flatMap((reached) => Array(left[reached]).fill(reached) as Reached[]));
  const free = shuffled(topics);
  requests.push(
    ...written,
    ...rest.map((reached): Made => {
      const received = `${MONTH}-${String(between(1, 30)).padStart(2, "0")}`;
      const made: Made = { received, source, ...(source === "guides" ? { guide: free.pop() } : {}), reached };
      // Most have found a home, or stopped looking, by now. Who they were is gone with that.
      if (reached === "contract" || received < `${MONTH}-10` || !chance(0.19)) return made;
      const client = someone(received);
      return {
        ...made,
        client: { ...client, ...(reached === "viewing" ? { stage: "applying", viewing_on: undefined } : reachedBy(client.stage) === "viewing" ? { stage: "answered" } : {}) },
      };
    }),
  );
}
requests.push(...CAST.filter(({ received }) => !received.startsWith(MONTH)).map(castAs));
for (let i = 0; i < 16; i++) {
  const received = daysFrom(TODAY, -between(0, 5));
  const source = pick(["friends", "guides", "listingSites", "listingSites", "ads"] as const);
  const client = someone(received);
  requests.push({ received, source, ...(source === "guides" ? { guide: pick(guides).id } : {}), reached: reachedBy(client.stage), client });
}
requests.sort((a, b) => a.received.localeCompare(b.received));

const searches: Wanted[] = [
  { looking_for: { min_bedrooms: 1, max_bedrooms: 1, max_monthly: 150_000, commute_to: "Shinjuku", max_commute_minutes: 30 }, people: 96 },
  { looking_for: { max_monthly: 100_000, no_key_money: true, commute_to: "Shibuya", max_commute_minutes: 40 }, people: 71 },
  { looking_for: { pet: "cat", max_monthly: 140_000 }, people: 52 },
  { looking_for: { furnished: true, max_monthly: 160_000, commute_to: "Tokyo", max_commute_minutes: 35 }, people: 44 },
  { looking_for: { min_bedrooms: 2, pet: "dog", max_monthly: 300_000, areas: ["Shibuya"] }, people: 41 },
  { looking_for: { min_bedrooms: 2, areas: ["Setagaya"], max_monthly: 220_000 }, people: 38 },
  { looking_for: { min_floor: 2, features: ["auto-lock", "elevator"], max_monthly: 130_000, commute_to: "Shinjuku", max_commute_minutes: 35 }, people: 33 },
  { looking_for: { areas: ["Minato"], pet: "dog", max_monthly: 180_000, min_bedrooms: 1 }, people: 23 },
  { looking_for: { areas: ["Yokohama"], min_bedrooms: 2, max_monthly: 160_000 }, people: 19 },
  { looking_for: { areas: ["Meguro"], home_types: ["house"], max_monthly: 250_000 }, people: 17 },
  { looking_for: { areas: ["Shinjuku"], min_bedrooms: 3, max_monthly: 280_000 }, people: 9 },
  { looking_for: { home_types: ["house"], parking: true }, people: 8 },
  { looking_for: { features: ["sea or river view"] }, people: 4 },
  { looking_for: { areas: ["Koto"], min_bedrooms: 2, max_monthly: 200_000, parking: true }, people: 3 },
];

// The homes in the chats are open, and one of the first for the newsletter may not be advertised, as happens.
const shown = [NEW_HOME, ...engine.call("search_listings", { ...CAST[0].looking_for, limit: 3 }).results.map(({ id }) => id)];
const forNewsletter = engine.call("search_listings", { ...searches[0].looking_for, sort: "newly_listed", limit: 5 }).results.map(({ id }) => id);
const kept = new Set([...shown, ...forNewsletter]);
const some = (share: number) => listings.map(({ id }) => id).filter((id) => chance(share) && !kept.has(id));
const network = { applied_for: some(0.05), no_ads: [...some(0.2), forNewsletter[1]].sort() };

const { requests: _, ...data }: AgencyData = {
  note: "Example data for the staff page and the MCP server for staff. Nobody in it is real. Made by scripts/agency/generate.mts.",
  today: TODAY,
  month: MONTH,
  costs,
  guides: guides.map(({ asked: _, ...guide }) => guide),
  searches,
  network,
  requests: [],
};
const rows = requests.map(({ client, ...request }, i) => JSON.stringify({ id: `RQ-${1001 + i}`, ...request, ...(client ? { client } : {}) }));
const facts = Object.entries(data).map(([key, value]) => `"${key}":${JSON.stringify(value)}`);
writeFileSync(new URL("../../data/agency.json", import.meta.url), `{\n${facts.join(",\n")},\n"requests":[\n${rows.join(",\n")}\n]}\n`);

const open = requests.filter(({ client }) => client);
console.log(
  `${requests.length} requests, ${open.length} of them open: ${STAFF.map((staff) => `${staff} ${open.filter(({ client }) => client?.staff === staff).length}`).join(", ")}`,
);
