// Writes listings.json (about 1,500 example homes) and region.json (stations, areas and the rail network).
// Where homes go, how big they are and what they cost follow the real figures in data/areas.js.
// The buildings, homes and individual prices are invented. Same seed, same homes.
import { readFileSync, writeFileSync } from "node:fs";
import { createTravel } from "../../src/domain/engine/index.ts";
import { LINES_JP, REGIONS_JP } from "./data/japanese.js";

const HOMES = +(process.argv[2] ?? 1500),
  TODAY = 2026;
const model = JSON.parse(readFileSync(new URL("./data/model.json", import.meta.url), "utf8"));
for (const line of new Set(model.stations.flatMap((s) => s.lines))) if (!LINES_JP[line]) throw new Error(`No Japanese name for the ${line} line in data/japanese.js`);
const areaOf = new Map(model.areas.map((a) => [a.name, a]));
const spots = model.stations.filter((s) => s.weight);
// Places beside real streets around each station: [walk minutes, longitude, latitude, then metres to the nearest
// expressway or national road, other main road, surface railway and water; 990 means that far or more].
const PLACES = JSON.parse(readFileSync(new URL("./data/spots.json", import.meta.url), "utf8"));

let seed;
const roll = (from) => {
  let t = Math.imul(from ^ (from >>> 15), 1 | from);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}; // mulberry32
const rnd = () => roll((seed = (seed + 0x6d2b79f5) | 0));
const hash = (text) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h;
};
const between = (a, b) => a + rnd() * (b - a),
  chance = (p) => rnd() < p,
  pick = (a) => a[Math.floor(rnd() * a.length)];
const normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// A free place at about the right walk. It has its own dice, so adding positions left every home as it was.
function placeFor(station, walk, name, taken) {
  const h = hash(name + station);
  let free = PLACES[station].filter((p) => !taken.has(`${p[1]},${p[2]}`));
  if (!free.length) free = PLACES[station]; // very large runs can fill a station
  const off = Math.min(...free.map((p) => Math.abs(p[0] - walk))),
    near = free.filter((p) => Math.abs(p[0] - walk) === off);
  const [, lng, lat, highway_m, main_road_m, rail_m, water_m] = near[(h >>> 0) % near.length];
  taken.add(`${lng},${lat}`);
  return { lat, lng, nearby: { highway_m, main_road_m, rail_m, water_m } };
}
function weighted(items, weights) {
  let r = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) if ((r -= weights[i]) < 0) return items[i];
  return items.at(-1);
}

// layout, bedrooms, smallest and largest m2
const LAYOUTS = [
  ["1R", 0, 16, 27],
  ["1K", 0, 19, 29],
  ["1DK", 1, 27, 37],
  ["1LDK", 1, 35, 54],
  ["2LDK", 2, 49, 76],
  ["3LDK", 3, 64, 95],
];
const MIX = { concrete: [0.1, 0.4, 0.07, 0.2, 0.15, 0.08], wood: [0.17, 0.42, 0.09, 0.13, 0.15, 0.04] };
const middle = LAYOUTS.map(([, , a, b]) => (a + b) / 2);
// Lean the usual mix of layouts toward small or large homes until its average size matches the area's.
const leaned = new Map();
function mixFor(type, target) {
  const k = `${type}${target}`;
  if (leaned.has(k)) return leaned.get(k);
  let lo = -0.2,
    hi = 0.2,
    w;
  for (let i = 0; i < 40; i++) {
    const t = (lo + hi) / 2;
    w = MIX[type].map((m, j) => m * Math.exp(t * (middle[j] - 35)));
    const mean = w.reduce((a, v, j) => a + v * middle[j], 0) / w.reduce((a, b) => a + b);
    mean < target ? (lo = t) : (hi = t);
  }
  leaned.set(k, w);
  return w;
}

const FEATURES = [
  "balcony",
  "auto-lock",
  "elevator",
  "delivery box",
  "bath dryer",
  "separate bath and toilet",
  "air conditioning",
  "floor heating",
  "bike parking",
  "corner unit",
  "walk-in closet",
  "home office nook",
  "fiber internet",
  "south-facing",
  "top floor",
  "garden",
  "sea or river view",
];
const SHARED = ["auto-lock", "delivery box", "bike parking", "fiber internet"]; // belong to the building, not the home
const FIRST =
  "Paper Lantern,Blue Heron,Second Kettle,Slow River,Tin Robot,Morning Radio,Cedar Ladder,Small Thunder,Apricot,Night Ferry,Folded Map,Quiet Bicycle,Glass Pear,North Window,Seven Umbrellas,Copper Teapot,Long Shadow,Red Postbox,Wooden Spoon,Half Moon,Lucky Button,Silver Thimble,Open Gate,Soft Rain,Tall Grass,Loose Thread,Early Swallow,Ink Bottle,Stone Lion,Warm Brick,Yellow Raincoat,Drifting Cloud,Little Harbor,Painted Crane,Rice Barrel,Third Bell,Velvet Moss,Empty Birdcage,Marble Staircase,Honest Clock,Green Pencil,Salted Plum,Whispering Pine,Broken Kite,Rolling Marble,Sunday Market,Winter Orange,Hidden Alley,Lost Mitten,Patient Snail,Bright Lacquer,Crooked Chimney,Two Sparrows,Sleepy Tram,Cotton Sail,Fern Hollow,Pocket Watch,Humming Wire,Old Compass,Maple Bridge,Twelve Steps,Faded Curtain,Wild Persimmon,Steady Anchor,Floating Leaf,Clay Whistle,Garden Snail,Cloud Ladder,Sugar Tin,Iron Lantern,Quick Fox,Ginger Cat,Mossy Step,Bamboo Flute,Black Umbrella,Tiny Orchestra,Good Neighbor,Last Train,Plum Rain,Kind Stranger,River Pebble,Spare Key,Round Window,Amber Lamp,Hollow Reed".split(
    ",",
  );
const LAST = {
  concrete: "Court,Terrace,Heights,Residence,Tower,Place,Gardens,Square,Plaza,Park Residence".split(","),
  wood: "Flats,Annex,Corner,Lodge,Rooms,Nest,Row,Yard".split(","),
  house: "House,Cottage,Villa".split(","),
};
const TOWERS = new Set(
  "Toyosu,Kachidoki,Tsukishima,Musashi-Kosugi,Shin-Takashima,Shibaurafuto,Ariake,Ariake-tennis-no-mori,Shinagawa,Tennozu Isle,Shin-Toyosu,Shinonome,Tamachi,Kaihimmakuhari,Minami-Senju,Shirokane-takanawa,Azabu-juban,Roppongi-itchome,Kawaguchi,Musashi-Urawa,Tachikawa,Yokohama,Nishi-shinjuku,Bashamichi".split(
    ",",
  ),
);

function build(fix) {
  seed = 20261222;
  const used = new Set(),
    out = [],
    ratio = { concrete: [], wood: [] };
  const nameFor = (type) => {
    for (;;) {
      const n = `${pick(FIRST)} ${pick(LAST[type])}`;
      if (!used.has(n)) {
        used.add(n);
        return n;
      }
      if (chance(0.02)) {
        const m = `${n} ${pick(["II", "East", "West", "North", "South"])}`;
        if (!used.has(m)) {
          used.add(m);
          return m;
        }
      }
    }
  };

  // 1. Share of homes per station: the area's leasing volume, split by people in walking distance, with luck mixed in.
  const total = new Map();
  for (const s of spots) total.set(s.area, (total.get(s.area) ?? 0) + s.weight);
  const share = spots.map((s) => (((areaOf.get(s.area).concrete.n + areaOf.get(s.area).wood.n) * s.weight) / total.get(s.area)) * Math.exp(0.35 * normal()));
  const count = new Array(spots.length).fill(0),
    ids = spots.map((_, i) => i);
  for (let i = 0; i < HOMES; i++) count[weighted(ids, share)]++;

  spots.forEach((s, i) => {
    const a = areaOf.get(s.area),
      T = s.central,
      taken = new Set();
    for (let left = count[i]; left > 0; ) {
      // 2. A building, then one or more homes in it.
      const type = chance(clamp(0.0018 * (T - 12), 0.006, 0.07)) ? "house" : chance(a.concrete.n / (a.concrete.n + a.wood.n)) ? "concrete" : "wood";
      const units = type === "house" ? 1 : Math.min(left, 1 + (chance(0.25) ? 1 : 0) + (type === "concrete" && chance(0.12) ? 1 : 0));
      left -= units;
      const age = Math.round(clamp(type === "house" ? between(3, 45) : 21 + 13 * normal(), 0, 55)),
        year = TODAY - age;
      const walk = Math.round(clamp(1 + -Math.log(rnd() * rnd() + 1e-9) * clamp(1.6 + T * 0.05, 2, 4.4) * 1.05 + (type === "house" ? 3 : 0), 1, type === "house" ? 24 : 20));
      const tower = type === "concrete" && TOWERS.has(s.name) && chance(0.4);
      let floors = type === "house" ? 2 : type === "wood" ? (chance(0.8) ? 2 : 3) : tower ? Math.round(between(20, 48)) : Math.round(clamp(3 + rnd() * rnd() * 15, 3, 15));
      const lift = type === "concrete" && (floors > 4 || chance([0, 0, 0, 0.25, 0.7][floors]));
      const shared =
        type === "house"
          ? chance(0.6)
            ? ["fiber internet"]
            : []
          : SHARED.filter((f) => chance(f === "auto-lock" ? (type === "wood" ? 0.12 : age < 20 ? 0.85 : 0.35) : f === "bike parking" ? 0.6 : age < 15 ? 0.6 : 0.2));
      const building = nameFor(tower ? "concrete" : type).replace(/ Tower$/, tower || floors > 9 ? " Tower" : " Heights");
      const at = placeFor(s.name, walk, building, taken);
      const fee = Math.round((clamp(900000 / T ** 1.15, 6000, 48000) * between(0.85, 1.15)) / 500) * 500;
      const pay = type !== "house" && chance(clamp(0.1 + 0.012 * (T - 15), 0.05, 0.65) * (type === "wood" ? 0.7 : 1));
      const petsOk = chance({ concrete: 0.27, wood: 0.14, house: 0.45 }[type]) ? pick(["small dog or cat", "small dog or cat", "cat only", "small dog only"]) : "none";
      const deposit = pick(type === "wood" || T > 40 ? [0, 0, 1, 1, 1] : [0, 1, 1, 1, 2]),
        key = pick(T > 40 ? [0, 0, 0, 1, 1] : [0, 0, 1, 1, 2]);
      let first;
      for (let u = 0; u < units; u++) {
        // 3. The home itself.
        let layout,
          bedrooms,
          size,
          inside = 1,
          parking = pay ? "space for a fee" : "none",
          floor = Math.max(1, Math.ceil(rnd() * floors));
        if (type === "house") {
          const [name, beds, lo, hi] = weighted(
            [
              ["2LDK", 2, 50, 66],
              ["3LDK", 3, 68, 92],
              ["4LDK", 4, 86, 112],
            ],
            T < 25 ? [4, 4.5, 1.5] : [2, 4.5, 3.5],
          );
          [layout, bedrooms, size, inside, floor] = [name, beds, between(lo, hi), 2, 1];
          if (chance(T < 22 ? 0.4 : T < 35 ? 0.65 : 0.88))
            parking = T < 34 && name === "3LDK" && chance(0.6) ? "built-in garage" : chance(0.45) ? "carport included" : "space included";
          if (parking === "built-in garage") inside = floors = 3;
        } else {
          const row = first && chance(0.65) ? first : weighted(LAYOUTS, mixFor(type, a[type].m2));
          first ??= row;
          [layout, bedrooms] = row;
          size = between(row[2], row[3]) * (type === "wood" ? 0.97 : 1);
          if ((layout === "1LDK" || layout === "2LDK") && size > 42 && chance(0.07)) {
            inside = 2;
            floor = Math.min(floor, floors - 1) || 1;
          }
          if (pay && T > 45 && chance(0.12)) parking = "space included";
        }
        size = Math.round(size * 10) / 10;
        const furnished = chance(type === "house" ? 0.05 : T < 22 ? 0.16 : 0.07);
        let f = [
          ...shared,
          ...FEATURES.filter(
            (x) =>
              !SHARED.includes(x) &&
              !["elevator", "top floor", "garden", "sea or river view", "separate bath and toilet", "air conditioning"].includes(x) &&
              chance(x === "balcony" ? 0.78 : x === "floor heating" ? (age < 18 ? 0.3 : 0.06) : age < 15 ? 0.46 : 0.26),
          ),
        ];
        if (lift) f.push("elevator");
        if (type !== "house" && floor === floors) f.push("top floor");
        if (size > 33 || chance(age < 25 ? 0.75 : 0.35)) f.push("separate bath and toilet");
        if (chance(type === "house" ? 0.55 : type === "wood" && floor === 1 ? 0.1 : 0.01)) f.push("garden");
        if (s.vibes.includes("riverside") && floor > 5 && chance(0.45)) f.push("sea or river view");
        f = FEATURES.filter((x) => f.includes(x));

        // 4. Price per m2: the area's real average, then this station and this home.
        const base = type === "house" ? { yen: a.concrete.yen * 0.8, m2: a.concrete.m2 } : a[type];
        const per =
          base.yen *
          (T / a.central) ** (model.slope * 0.6) *
          (size / base.m2) ** -0.2 *
          Math.exp(-0.0085 * (age - 21) - 0.009 * (walk - 7) + 0.05 * normal()) *
          (1 + 0.004 * clamp(floor - 4, -2, 30)) *
          (furnished ? 1.12 : 1) *
          (inside > 1 && type !== "house" ? 1.04 : 1);
        if (type !== "house") ratio[type].push(per / a[type].yen);
        const rent = Math.round((per * (fix[type] ?? fix.concrete) * size) / 1000) * 1000;
        out.push({
          id: "",
          building,
          home_type: type,
          ward: s.ward,
          station: s.name,
          walk_minutes: walk,
          ...at,
          rent,
          management_fee: type === "house" ? 0 : Math.round(clamp(rent * between(0.03, 0.07), 2000, 30000) / 1000) * 1000,
          layout,
          bedrooms,
          size_m2: size,
          floor,
          floors_in_building: floors,
          floors_inside: inside,
          year_built: year,
          deposit_months: type === "house" ? Math.max(1, deposit) : deposit,
          key_money_months: key,
          agency_fee_months: pick([0.5, 1, 1]),
          pets: petsOk,
          parking,
          ...(parking === "space for a fee" ? { parking_fee: fee } : {}),
          furnished,
          features: f,
          available_from: pick(["2026-12-26", "2027-01-05", "2027-01-15", "2027-02-01", "2027-02-15", "2027-03-01"]),
          last_checked: `2026-12-${String(22 - Math.floor(rnd() * rnd() * 14)).padStart(2, "0")}`,
        });
      }
    }
  });
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  out.forEach((l, i) => (l.id = `TR-${1001 + i}`));
  return { out: out.map(addLater), ratio };
}

// What homes got after they were made. Each detail has its own dice, by the home's number, so that all the rest stayed as it was.
function addLater({ last_checked, ...home }) {
  const luck = (what) => roll(hash(`${what} ${home.id}`));
  // Most homes have one. In older ones the tenant often brings their own.
  const age = TODAY - home.year_built,
    cooled = home.furnished || luck("air conditioning") < (age < 15 ? 0.94 : age < 30 ? 0.82 : 0.62);
  // New homes come in all the time and most go within weeks, so few have been listed for long.
  const days = Math.min(120, Math.floor(-24 * Math.log(1 - luck("listed"))));
  const listed = new Date(Date.parse(last_checked) - days * 86_400_000);
  return {
    ...home,
    features: FEATURES.filter((x) => home.features.includes(x) || (x === "air conditioning" && cooled)),
    listed_on: listed.toISOString().slice(0, 10),
    last_checked,
  };
}

// The adjustments for size, age and so on nudge the average, so measure that once and correct for it.
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const trial = build({ concrete: 1, wood: 1 }).ratio,
  fix = { concrete: 1 / mean(trial.concrete), wood: 1 / mean(trial.wood) };
const listings = build(fix).out;

const rows = (v) => "[\n" + v.map((x) => JSON.stringify(x)).join(",\n") + "\n]";
const note =
  "Example homes for a prototype. Stations and rail lines are real. How many homes each area has, their sizes and prices follow real averages; the homes, buildings and individual prices are invented. Travel times are estimates.";
writeFileSync(new URL("../../data/listings.json", import.meta.url), rows(listings) + "\n");
writeFileSync(
  new URL("../../data/region.json", import.meta.url),
  `{"note":${JSON.stringify(note)},\n"hubs":["Shibuya","Shinjuku","Tokyo","Roppongi","Shinagawa","Ikebukuro","Yokohama"],\n"features":${JSON.stringify(FEATURES)},\n"vibes":["cafes","family","green","international","nightlife","old-town","quiet","riverside","shopping"],\n"areas":${rows(model.areas.map(({ name, region, central }) => ({ name, region, central })))},\n"jp":${JSON.stringify({ regions: REGIONS_JP, wards: model.wards, lines: LINES_JP })},\n"stations":${rows(model.stations.map(({ central, weight, ...s }) => ({ ...s, vibes: s.vibes ?? [] })))},\n"network":${JSON.stringify(model.network)}}\n`,
);

// ---- report: these homes against the real averages ----
const line = (label, ls, real) => {
  const v = ls.map((l) => l.rent / l.size_m2);
  console.log(
    label.padEnd(22),
    String(ls.length).padStart(5),
    "homes",
    ls.length ? `${mean(ls.map((l) => l.size_m2)).toFixed(1)} m2  ${Math.round(mean(v))} yen/m2` : "",
    real ? `(real ${real.m2} m2, ${real.yen})` : "",
  );
};
const regionOf = (l) => areaOf.get(model.stations.find((s) => s.name === l.station).area).region;
const byRegion = Object.groupBy(listings, regionOf);
for (const [r, ls] of Object.entries(byRegion))
  for (const t of ["concrete", "wood"]) {
    const as = model.areas.filter((a) => a.region === r),
      n = as.reduce((x, a) => x + a[t].n, 0),
      w = (k) => as.reduce((x, a) => x + a[t].n * a[t][k], 0) / n;
    line(
      `${r} ${t}`,
      ls.filter((l) => l.home_type === t),
      { m2: w("m2").toFixed(1), yen: Math.round(w("yen")) },
    );
  }
line(
  "houses",
  listings.filter((l) => l.home_type === "house"),
);
line(
  "maisonettes",
  listings.filter((l) => l.home_type !== "house" && l.floors_inside > 1),
);
const per = Object.values(Object.groupBy(listings, (l) => l.station))
  .map((v) => v.length)
  .sort((a, b) => b - a);
console.log("stations with homes:", per.length, " most at one station:", per[0], " with just one:", per.filter((x) => x === 1).length);
console.log(
  "layouts:",
  Object.entries(Object.groupBy(listings, (l) => l.layout))
    .map(([k, v]) => `${k} ${v.length}`)
    .join(", "),
);
console.log(
  "parking:",
  Object.entries(Object.groupBy(listings, (l) => l.parking))
    .map(([k, v]) => `${k} ${v.length}`)
    .join(", "),
);
