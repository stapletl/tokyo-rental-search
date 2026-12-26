// Starts the real server and talks to it as an MCP client would.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterAll, test } from "vitest";
import { createEngine, createTravel } from "../src/domain/engine/index.ts";

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const listings = read("../data/listings.json"),
  map = read("../data/region.json"),
  { stations, areas } = map,
  model = read("../scripts/listings/data/model.json");
const client = new Client({ name: "test", version: "1" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("../mcp/server.ts", import.meta.url))] }));
const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  return r.isError ? { error: r.content[0].text } : JSON.parse(r.content[0].text);
};
afterAll(() => client.close());
const at = new Map(stations.map((s) => [s.name, s])),
  region = (l) => areas.find((a) => a.name === at.get(l.station).area).region;
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const travel = createTravel(map),
  ix = (n) => stations.findIndex((s) => s.name === n),
  ride = (from, to) => travel(ix(to))[ix(from)] - 5;

test("lists four tools", async () => assert.equal((await client.listTools()).tools.length, 4));

test("search agrees with an independent count", async () => {
  const r = await call("search_listings", { areas: ["Setagaya", "Yokohama"], max_monthly: 180000, min_bedrooms: 1, no_key_money: true, limit: 20 });
  const expected = listings.filter(
    (l) => (l.ward === "Setagaya" || region(l) === "Yokohama") && l.rent + l.management_fee <= 180000 && l.bedrooms >= 1 && l.key_money_months === 0,
  );
  assert.ok(expected.length > 5);
  assert.equal(r.total_matches, expected.length);
});

test("pets, vibes, features and parking all apply", async () => {
  const r = await call("search_listings", { pet: "cat", vibes: ["quiet"], features: ["balcony"], parking: true, limit: 20 });
  assert.ok(r.total_matches > 0);
  for (const x of r.results) {
    assert.match(x.pets, /cat/);
    assert.ok(x.scores.quiet >= 6);
    assert.ok(x.features.includes("balcony"));
    assert.notEqual(x.parking, "none");
  }
});

test("houses have an upstairs, and some have a garage", async () => {
  const r = await call("search_listings", { home_types: ["house"], limit: 20 });
  assert.ok(r.total_matches > 20 && r.results.every((x) => x.floors_inside >= 2));
  assert.ok(listings.some((l) => l.parking === "built-in garage"));
});

test("areas can be a region, a city or one ward, however they are written", async () => {
  const n = async (a) => (await call("search_listings", { areas: [a] })).total_matches;
  assert.equal(await n("meguro-ku"), await n("Meguro Ward"));
  assert.equal(await n("Yokohama"), listings.filter((l) => l.ward.startsWith("Yokohama ")).length);
  assert.equal(await n("Kohoku"), await n("Yokohama Kohoku"));
});

test("train times are close to real ones", async () => {
  for (const [from, to, real] of [
    ["Yokohama", "Shibuya", 27],
    ["Kichijoji", "Shinjuku", 15],
    ["Omiya", "Tokyo", 32],
    ["Tachikawa", "Shinjuku", 27],
    ["Funabashi", "Tokyo", 26],
    ["Machida", "Shinjuku", 34],
  ]) {
    const m = ride(from, to);
    assert.ok(Math.abs(m - real) <= 7, `${from} to ${to}: ${m} against ${real}`);
  }
});

test("commute filter works to any station", async () => {
  const r = await call("search_listings", { commute_to: "Otemachi", max_commute_minutes: 30, sort: "commute", limit: 20 });
  assert.ok(r.total_matches > 50 && r.results.every((x, i, a) => x.commute.minutes <= 30 && (!i || a[i - 1].commute.minutes <= x.commute.minutes)));
});

test("every sort order runs in its own direction", async () => {
  const by = {
    monthly_low: (r) => r.monthly_total,
    monthly_high: (r) => -r.monthly_total,
    size_large: (r) => -r.size_m2,
    newest: (r) => -r.year_built,
    newly_listed: (r) => -Date.parse(r.listed_on),
    walk_short: (r) => r.walk_minutes,
  };
  for (const base of [{ max_monthly: 200000 }, { prefer: { quiet: 5, nightlife: 4 }, max_monthly: 200000 }])
    for (const [sort, f] of Object.entries(by)) {
      const r = await call("search_listings", { ...base, sort, limit: 20 });
      assert.equal(r.sorted_by, sort);
      assert.ok(r.results.length === 20 && r.results.every((x, i, a) => !i || f(a[i - 1]) <= f(x)), sort);
    }
});

test("about 1,500 homes, sparser and cheaper with distance", async () => {
  assert.equal(listings.length, 1500);
  const rings = [
    [0, 20],
    [20, 30],
    [30, 42],
    [42, 99],
  ].map(([a, b]) => {
    const as = new Set(model.areas.filter((x) => x.central >= a && x.central < b).map((x) => x.name));
    const ls = listings.filter((l) => as.has(at.get(l.station).area) && l.home_type !== "house");
    return { yen: mean(ls.map((l) => l.rent / l.size_m2)), per100k: (ls.length / model.areas.filter((x) => as.has(x.name)).reduce((t, x) => t + x.pop, 0)) * 1e5 };
  });
  for (let i = 1; i < rings.length; i++) {
    assert.ok(rings[i].yen < rings[i - 1].yen);
    assert.ok(rings[i].per100k < rings[i - 1].per100k);
  }
});

test("regional prices are within 8% of the real averages", async () => {
  for (const r of [...new Set(areas.map((a) => a.region))])
    for (const t of ["concrete", "wood"]) {
      const as = model.areas.filter((a) => a.region === r),
        real = as.reduce((x, a) => x + a[t].n * a[t].yen, 0) / as.reduce((x, a) => x + a[t].n, 0);
      const made = mean(listings.filter((l) => l.home_type === t && region(l) === r).map((l) => l.rent / l.size_m2));
      assert.ok(Math.abs(made / real - 1) < 0.08, `${r} ${t}: ${Math.round(made)} against ${Math.round(real)}`);
    }
});

test("map box, landmark and drawn shape find the right homes", async () => {
  const all = async (a) => await call("search_listings", { ...a, limit: 20 });
  const box = [139.69, 35.64, 139.73, 35.67],
    inBox = listings.filter((l) => l.lng >= box[0] && l.lng <= box[2] && l.lat >= box[1] && l.lat <= box[3]).length;
  assert.ok(inBox > 5);
  assert.equal((await all({ map_area: box })).total_matches, inBox);
  // The same box drawn as a shape gives the same homes; a triangle over half of it gives fewer.
  const [w, s, e, n] = box;
  assert.equal(
    (
      await all({
        map_shape: [
          [w, s],
          [e, s],
          [e, n],
          [w, n],
        ],
      })
    ).total_matches,
    inBox,
  );
  assert.ok(
    (
      await all({
        map_shape: [
          [w, s],
          [e, s],
          [e, n],
        ],
      })
    ).total_matches < inBox,
  );
  const one = await all({ near: { lat: 35.7148, lng: 139.7737, km: 1.5, place: "Ueno Park" } }),
    two = await all({ near: { lat: 35.7148, lng: 139.7737, km: 3 } });
  assert.ok(one.total_matches > 0 && two.total_matches > one.total_matches);
  assert.ok(one.results.every((x) => Math.hypot((x.lng - 139.7737) * 90.4, (x.lat - 35.7148) * 111.2) <= 1.52));
});

test("every home stands within its walk of the station", async () => {
  for (const l of listings) {
    const s = stations.find((x) => x.name === l.station),
      min = (Math.hypot((l.lng - s.lng) * 90.4, (l.lat - s.lat) * 111.2) * 1000 * 1.27) / 80;
    assert.ok(min <= l.walk_minutes + 4, `${l.id} ${min}`);
  }
});

test("a quiet home close to nightlife can be found", async () => {
  const r = await call("search_listings", { prefer: { quiet: 5, nightlife: 4 }, limit: 20 });
  assert.equal(r.total_matches, 1500);
  assert.ok(r.good_fits > 30 && r.good_fits < 600);
  assert.ok(r.results.every((x, i, a) => x.fit >= 70 && x.scores.quiet >= 6 && x.scores.nightlife >= 6 && (!i || a[i - 1].fit >= x.fit)));
  assert.match(r.results[0].why.join(), /quiet spot.* min (walk|by train) to .*nightlife/);
  const near = await call("search_listings", { close_to: { nightlife: 15 }, vibes: ["quiet"], limit: 20 });
  assert.ok(near.total_matches > 50);
  assert.ok(near.results.every((x) => +x.why[0].match(/^\d+/)[0] <= 15));
});

test("preferences rank homes and never rule them out", async () => {
  const f = { min_bedrooms: 2, max_monthly: 200000 },
    plain = await call("search_listings", f),
    ranked = await call("search_listings", { ...f, prefer: { green: 5, "old-town": 5, spacious: 2 } });
  assert.equal(ranked.total_matches, plain.total_matches);
  assert.ok(ranked.results.length > 0);
  // Turning one wish up moves the results that way.
  const avg = async (prefer) => mean((await call("search_listings", { prefer, limit: 20 })).results.map((x) => x.scores.cafes));
  assert.ok((await avg({ quiet: 3, cafes: 5 })) > (await avg({ quiet: 5, cafes: 1 })));
});

test("quiet scores follow the surroundings", async () => {
  const engine = createEngine({ ...map, listings }),
    group = (f) => mean(listings.filter(f).map((l) => engine.scores(l).quiet));
  assert.ok(group((l) => l.nearby.highway_m <= 50) + 3 < group((l) => l.nearby.highway_m > 400 && l.nearby.main_road_m > 200));
  assert.ok(group((l) => ["Shinjuku-sanchome", "Ikebukuro", "Kamata", "Ueno"].includes(l.station)) + 2 < group((l) => l.nearby.main_road_m > 250));
});

test("an impossible search says what to loosen", async () => {
  const r = await call("search_listings", { areas: ["Minato"], min_bedrooms: 2, max_monthly: 90000 });
  assert.equal(r.total_matches, 0);
  assert.ok(r.loosen_one_filter.some((x) => x.drop === "max_monthly" && x.matches_without_it > 0));
});

test("move-in cost adds up", async () => {
  for (const l of listings.slice(0, 200)) {
    const g = await call("get_listing", { id: l.id });
    assert.equal(
      g.move_in.total,
      l.rent +
        l.management_fee +
        l.rent * l.deposit_months +
        l.rent * l.key_money_months +
        Math.round(l.rent * l.agency_fee_months * 1.1) +
        Math.round((l.rent + l.management_fee) / 2) +
        40000,
    );
  }
});

test("compare finds the cheapest over the stay", async () => {
  const r = await call("compare_listings", { ids: ["TR-1001", "TR-1002", "TR-1003"], commute_to: "Tokyo", stay_months: 12 });
  assert.equal(r.winners.lowest_effective_monthly_cost, [...r.listings].sort((a, b) => a.effective_monthly_cost - b.effective_monthly_cost)[0].id);
});

test("any pet takes in cats and dogs, and a view is a wish that hides nothing", async () => {
  const total = async (args) => (await call("search_listings", args)).total_matches;
  const [any, cat, dog] = [await total({ pet: "any" }), await total({ pet: "cat" }), await total({ pet: "dog" })];
  assert.ok(any > cat && any > dog && any < cat + dog, `${any}, ${cat}, ${dog}`);
  assert.equal(await total({ pet: "any", prefer: { view: 5 } }), any);
});

// Everything here is read by the model on every request, so it costs time and money. Some hosts also cap it.
test("tools and results stay small", async () => {
  const bytes = (x) => Buffer.byteLength(typeof x === "string" ? x : JSON.stringify(x));
  for (const t of (await client.listTools()).tools) {
    assert.ok(bytes(t.description) < 900, t.name);
    assert.ok(bytes(t.inputSchema) < 4200, `${t.name}: ${bytes(t.inputSchema)}`);
  }
  for (const [name, args] of [
    ["search_listings", { limit: 20, commute_to: "Tokyo", prefer: { quiet: 5, nightlife: 4, green: 3 } }],
    ["list_options", {}],
    ...areas.slice(0, 12).map((a) => ["list_options", { area: a.name }]),
    ...[...new Set(areas.map((a) => a.region))].map((g) => ["list_options", { area: g }]),
    ["get_listing", { id: "TR-1001" }],
  ]) {
    const n = bytes(await call(name, args));
    assert.ok(n < 28000, `${name} ${JSON.stringify(args)}: ${n}`);
  }
});

test("layout, floor, and walking and cycling times", async () => {
  const a = await call("search_listings", { layouts: ["1ldk"], max_floor: 2, features: ["elevator", "bike parking"], limit: 20 });
  assert.ok(a.total_matches > 0);
  for (const r of a.results) {
    const l = listings.find((x) => x.id === r.id);
    assert.equal(l.layout, "1LDK");
    assert.ok(l.floor <= 2 && l.features.includes("elevator") && l.features.includes("bike parking"));
  }
  assert.equal(a.total_matches, listings.filter((l) => l.layout === "1LDK" && l.floor <= 2 && l.features.includes("elevator") && l.features.includes("bike parking")).length);
  const near = await call("search_listings", { near: { lat: 35.6951, lng: 139.7029, km: 2, place: "Kabukicho" }, commute_to: "Shinjuku", limit: 20 });
  for (const r of near.results) {
    assert.equal(r.near.to, "Kabukicho");
    assert.ok(r.near.km <= 2 && r.near.walk_minutes <= 33 && r.near.bike_minutes <= 13);
    assert.ok(r.commute.bike_minutes <= r.commute.walk_minutes);
    assert.ok(r.commute.minutes <= Math.max(r.commute.walk_minutes, 25));
  }
});

test("train line, lowest floor, largest size and air conditioning", async () => {
  const args = { lines: ["Chuo Line"], min_floor: 2, max_size_m2: 40, features: ["air conditioning"], limit: 20 };
  const r = await call("search_listings", args);
  const right = listings.filter((l) => at.get(l.station).lines.some((line) => /^Chuo/.test(line)) && l.floor >= 2 && l.size_m2 <= 40 && l.features.includes("air conditioning"));
  assert.ok(right.length > 20);
  assert.equal(r.total_matches, right.length);
  for (const x of r.results) assert.ok(right.some((l) => l.id === x.id));
  assert.match((await call("search_listings", { lines: ["Central"] })).error, /Unknown train line "Central".*Yamanote/);
});

test("it writes US spelling, and still takes the old name of a feature", async () => {
  const old = await call("search_listings", { features: ["Fibre internet"], limit: 20 });
  assert.equal(old.total_matches, listings.filter((l) => l.features.includes("fiber internet")).length);
  assert.ok(old.total_matches > 100);
  const { tools } = await client.listTools();
  const said = JSON.stringify([tools, client.getInstructions(), old, await call("get_listing", { id: old.results[0].id }), await call("list_options")]);
  assert.match(said, /fiber internet/);
  assert.doesNotMatch(said, /fibre|metre|itemis|modell|authoris|colour|centre|neighbour/i);
});

test("bad input gets a useful message", async () => {
  assert.match((await call("search_listings", { areas: ["Osaka"] })).error, /Regions: .*Yokohama/);
  assert.match((await call("search_listings", { commute_to: "Shibuyaa" })).error, /Did you mean: .*Shibuya/);
  assert.match((await call("search_listings", { max_commute_minutes: 20 })).error, /commute_to/);
  assert.match((await call("search_listings", { map_area: [139.8, 35.6, 139.7, 35.7] })).error, /west, south, east, north/);
  assert.match((await call("search_listings", { near: { lat: 139.7, lng: 35.6 } })).error, /"lat" and "lng"/);
  assert.match((await call("search_listings", { prefer: { sunny: 3 } })).error, /does not know "sunny".*quiet/);
  assert.match((await call("search_listings", { close_to: { nightlife: 500 } })).error, /1 to 120/);
  assert.match((await call("search_listings", { prefer: { short_commute: 3 } })).error, /commute_to/);
  assert.match((await call("search_listings", { colour: "red" })).error, /Unknown filter/);
  assert.match((await call("get_listing", { id: "TR-9" })).error, /No listing/);
});
