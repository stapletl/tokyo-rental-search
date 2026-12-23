// Turns everything the engine, the floor plans and the 3D geometry produce into short, comparable records.
// `record.ts` ran this once over the original artifact code. The tests run it over the code in src/.
import { createHash } from "node:crypto";

const sha = (text: string) => createHash("sha1").update(text).digest("hex").slice(0, 16);

/** JSON with numbers rounded to 1/10,000, typed arrays reduced to a digest and functions left out. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v) => {
    if (ArrayBuffer.isView(v)) {
      const hash = createHash("sha1");
      const rounded = Int32Array.from(v as unknown as ArrayLike<number>, (n) => Math.round(n * 1e4));
      hash.update(new Uint8Array(rounded.buffer));
      return `${rounded.length}:${hash.digest("hex").slice(0, 16)}`;
    }
    if (typeof v === "number") return Math.round(v * 1e4) / 1e4;
    return v;
  });
}

type Args = Record<string, unknown>;
type Call = [name: string, args: Args];

/** The same random numbers every time. */
function randomizer(seed: number) {
  let s = seed;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)] as T;
  return { next, pick, some: <T>(list: readonly T[], most: number) => Array.from({ length: 1 + Math.floor(next() * most) }, () => pick(list)) };
}

const VIBES = ["quiet", "nightlife", "cafes", "green", "riverside", "family", "shopping", "old-town", "international"];
const CLOSE = VIBES.filter((v) => v !== "quiet" && v !== "family");
const STATIONS = ["Shibuya", "Shinjuku", "Tokyo", "Yokohama", "Otemachi", "Kichijoji", "Omiya", "Chiba", "Ueno", "Hachioji", "Kamata"];
const AREAS = ["Tokyo 23 wards", "Western Tokyo", "Yokohama", "Kawasaki", "Saitama", "Chiba", "Meguro", "Setagaya", "Urayasu", "Yokohama Naka", "kohoku", "Shibuya-ku"];
const FEATURES = ["balcony", "auto-lock", "elevator", "delivery box", "separate bath and toilet", "bike parking", "home office nook"];
const SORTS = ["best_value", "monthly_low", "monthly_high", "move_in_low", "size_large", "newest", "walk_short"];

function searches(count: number): Args[] {
  const r = randomizer(20261223);
  const filters: ((a: Args) => void)[] = [
    (a) => (a.areas = r.some(AREAS, 2)),
    (a) => (a.stations = r.some(STATIONS, 3)),
    (a) => (a.map_area = [139.5 + r.next() * 0.2, 35.5 + r.next() * 0.1, 139.75 + r.next() * 0.2, 35.68 + r.next() * 0.2]),
    (a) =>
      (a.map_shape = [
        [139.6, 35.6],
        [139.8, 35.6 + r.next() * 0.05],
        [139.82, 35.75],
        [139.65, 35.78],
      ]),
    (a) => (a.near = { lat: 35.6 + r.next() * 0.15, lng: 139.6 + r.next() * 0.2, km: 1 + Math.round(r.next() * 8), ...(r.next() < 0.5 ? { place: "Ueno Park" } : {}) }),
    (a) => (a.vibes = [r.pick(VIBES)]),
    (a) => (a.close_to = { [r.pick(CLOSE)]: 5 + Math.round(r.next() * 30) }),
    (a) => (a.prefer = Object.fromEntries(r.some([...VIBES, "cheap", "spacious", "new", "short_walk"], 4).map((k) => [k, 1 + Math.floor(r.next() * 5)]))),
    (a) => (a.home_types = r.some(["concrete", "wood", "house"], 2)),
    (a) => (a.two_floors = r.next() < 0.5),
    (a) => (a.max_monthly = 50000 + Math.round(r.next() * 25) * 10000),
    (a) => (a.min_monthly = 40000 + Math.round(r.next() * 10) * 10000),
    (a) => (a.max_move_in_cost = 200000 + Math.round(r.next() * 10) * 100000),
    (a) => (a.min_bedrooms = Math.floor(r.next() * 4)),
    (a) => (a.max_bedrooms = Math.floor(r.next() * 4)),
    (a) => (a.min_size_m2 = 15 + Math.round(r.next() * 60)),
    (a) => (a.max_floor = 1 + Math.floor(r.next() * 10)),
    (a) => (a.layouts = r.some(["1R", "1K", "1DK", "1LDK", "2LDK", "3LDK", "4LDK"], 3)),
    (a) => (a.max_walk_minutes = 3 + Math.floor(r.next() * 15)),
    (a) => Object.assign(a, { commute_to: r.pick(STATIONS) }, r.next() < 0.7 ? { max_commute_minutes: 15 + Math.round(r.next() * 50) } : {}),
    (a) => (a.no_key_money = true),
    (a) => (a.no_deposit = true),
    (a) => (a.pet = r.pick(["cat", "dog"])),
    (a) => (a.parking = true),
    (a) => (a.furnished = r.next() < 0.5),
    (a) => (a.features = r.some(FEATURES, 2)),
    (a) => (a.built_since = 1980 + Math.floor(r.next() * 45)),
    (a) => (a.available_by = `2027-0${1 + Math.floor(r.next() * 4)}-15`),
    (a) => (a.sort = r.pick(SORTS)),
  ];
  return Array.from({ length: count }, () => {
    const args: Args = {};
    for (let n = Math.floor(r.next() * 5); n >= 0; n--) r.pick(filters)(args);
    if (args.commute_to && r.next() < 0.3) args.sort = "commute";
    if (args.commute_to && args.prefer && r.next() < 0.5) args.prefer = { ...(args.prefer as object), short_commute: 4 };
    return { ...args, limit: 20 };
  });
}

/** Inputs that must be refused, with the same words each time. */
const REFUSED: Call[] = [
  ["search_listings", { areas: ["Osaka"] }],
  ["search_listings", { commute_to: "Shibuyaa" }],
  ["search_listings", { commute_to: "zzz" }],
  ["search_listings", { max_commute_minutes: 20 }],
  ["search_listings", { map_area: [139.8, 35.6, 139.7, 35.7] }],
  ["search_listings", { map_shape: [[1, 2]] }],
  ["search_listings", { near: { lat: 139.7, lng: 35.6 } }],
  ["search_listings", { near: { lat: 35.7, lng: 139.7, km: 90 } }],
  ["search_listings", { prefer: { sunny: 3 } }],
  ["search_listings", { prefer: { quiet: 9 } }],
  ["search_listings", { prefer: [1] }],
  ["search_listings", { close_to: { nightlife: 500 } }],
  ["search_listings", { prefer: { short_commute: 3 } }],
  ["search_listings", { colour: "red" }],
  ["search_listings", { max_monthly: "cheap" }],
  ["search_listings", { max_monthly: -1 }],
  ["search_listings", { pet: "horse" }],
  ["search_listings", { home_types: ["castle"] }],
  ["search_listings", { layouts: ["9LDK"] }],
  ["search_listings", { vibes: ["sunny"] }],
  ["search_listings", { features: ["pool"] }],
  ["search_listings", { available_by: "soon" }],
  ["search_listings", { sort: "best_fit" }],
  ["search_listings", { sort: "commute" }],
  ["get_listing", {}],
  ["get_listing", { id: "TR-9" }],
  ["compare_listings", { ids: ["TR-1001"] }],
  ["compare_listings", { ids: ["TR-1001", "TR-1002"], stay_months: 0.5 }],
  ["list_options", { area: "Osaka" }],
  ["no_such_tool", {}],
];

// biome-ignore lint/suspicious/noExplicitAny: the original code has no types
type Any = any;

export function captureEngine(createEngine: (data: Any) => Any, tools: unknown, data: Any) {
  const engine = createEngine(data);
  const tryCall = ([name, args]: Call) => {
    try {
      return engine.call(name, args);
    } catch (e) {
      return { error: (e as Error).message };
    }
  };
  const records: Record<string, unknown> = { tools: sha(JSON.stringify(tools)) };
  for (const args of searches(240)) {
    const result = tryCall(["search_listings", args]);
    let whole: unknown = null;
    if (!result.error) {
      // `match` is what the page uses: every hit in order, with its fit and the parts of the fit.
      const { limit: _, ...rest } = args;
      const m = engine.match(rest, args.prefer ? (args.max_monthly as number) % 20000 === 0 : false);
      whole = sha(canonical([m.hits.map((l: Any) => l.id), m.passed, m.good, m.loosen, m.fits && [...m.fits], m.parts && m.hits.slice(0, 5).map(m.parts)]));
    }
    records[`search ${JSON.stringify(args)}`] = result.error ?? {
      total: result.total_matches,
      first: result.results
        .slice(0, 5)
        .map((x: Any) => x.id)
        .join(" "),
      all: sha(canonical(result)),
      match: whole,
    };
  }
  for (const call of REFUSED) records[`refuse ${JSON.stringify(call)}`] = tryCall(call).error ?? "accepted";
  const ids: string[] = data.listings.map((l: Any) => l.id);
  records.listings = sha(canonical(ids.map((id, i) => tryCall(["get_listing", { id, ...(i % 3 ? { commute_to: STATIONS[i % STATIONS.length] } : {}) }]))));
  records.around = sha(canonical(data.listings.map((l: Any) => engine.around(l, { prefer: { cafes: 3 } }))));
  records.compare = sha(
    canonical(
      ids
        .slice(0, 300)
        .map((_, i) => tryCall(["compare_listings", { ids: ids.slice(i, i + 2 + (i % 4)), ...(i % 2 ? { commute_to: STATIONS[i % STATIONS.length], stay_months: 6 + i } : {}) }])),
    ),
  );
  records.options = sha(canonical([tryCall(["list_options", {}]), ...AREAS.map((area) => tryCall(["list_options", { area }]))]));
  records.reach = sha(canonical(STATIONS.map((s) => [...engine.reach(s)])));
  return records;
}

export function capturePlans(plans: Any, listings: Any[], rooms: unknown) {
  // biome-ignore lint/correctness/useHookAtTopLevel: the original's name for loading the furniture, not a React hook
  plans.useRooms(rooms);
  const chosen = plans.assignPlans(listings);
  return Object.fromEntries(listings.map((l) => [l.id, `${sha(plans.planSVG(l, chosen.get(l.id)))} ${sha(canonical(plans.planModel(l, chosen.get(l.id))))}`]));
}

/** Every tenth home: the geometry of all 1,500 takes about 15 seconds. */
export function captureHouses(plans: Any, house: Any, listings: Any[], rooms: unknown) {
  // biome-ignore lint/correctness/useHookAtTopLevel: the original's name for loading the furniture, not a React hook
  plans.useRooms(rooms);
  const chosen = plans.assignPlans(listings);
  return Object.fromEntries(listings.filter((_, i) => i % 10 === 0).map((l) => [l.id, sha(canonical(house.buildHome(plans.planModel(l, chosen.get(l.id)))))]));
}
