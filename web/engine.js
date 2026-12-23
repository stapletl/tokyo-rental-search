// The search engine. Plain functions over the listing data, with no dependencies,
// so the MCP server (server.js) and the demo web page run exactly the same code.

// Minutes by train from one station to every other, over the real rail network.
// Boarding costs 5 minutes of waiting and walking, trains that run through onto the next line cost almost nothing.
export function createTravel({ network, stations }) {
  const N = stations.length, at = stations.map(() => []), states = [], next = [];
  for (const [s, svc] of network.services.entries()) svc.stops.forEach((st, p) => {
    const id = states.length; states.push({ st, code: svc.code, s }); next.push([]); at[st].push(id);
    if (p) { const m = svc.mins[p - 1]; next[id].push([id - 1, m]); next[id - 1].push([id, m]); }
  });
  const through = new Set(network.through.flatMap(([a, b]) => [`${a},${b}`, `${b},${a}`]));
  at.forEach((ids) => { for (const a of ids) for (const b of ids) if (a !== b && states[a].s !== states[b].s) { const x = states[a].code, y = states[b].code; if (x === y) next[a].push([b, 2.5]); else if (through.has(`${x},${y}`)) next[a].push([b, 0.5]); } });
  const walks = stations.map(() => []); for (const [a, b, m] of network.walks) { walks[a].push([b, m]); walks[b].push([a, m]); }
  const cache = new Map();
  function run(starts) {
    const best = new Float64Array(N + states.length).fill(Infinity), origin = new Int32Array(N + states.length).fill(-1), buckets = []; // times go in tenths of a minute
    const push = (i, t, from) => { if (t < best[i] - 1e-9) { best[i] = t; origin[i] = from; (buckets[Math.round(t * 10)] ??= []).push([i, t]); } };
    for (const s of starts) push(s, 0, s);
    for (let k = 0; k < buckets.length; k++) for (const [i, t] of buckets[k] ?? []) {
      if (t > best[i] + 1e-9) continue;
      const from = origin[i];
      if (i < N) { for (const id of at[i]) push(N + id, t + 5, from); for (const [j, m] of walks[i]) push(j, t + m, from); }
      else { const id = i - N; push(states[id].st, t, from); for (const [j, m] of next[id]) push(N + j, t + m, from); }
    }
    return { minutes: best.slice(0, N), origin: origin.slice(0, N) };
  }
  const travel = (from) => { if (!cache.has(from)) cache.set(from, run([from]).minutes); return cache.get(from); };
  travel.nearest = run; // from many places at once: the time to the closest one, and which one it is
  return travel;
}

// What a person can ask to be ranked by. The first nine are the "vibes"; the rest are about the home itself.
const EXTRA = ["cheap", "spacious", "new", "short_commute", "short_walk"];
const NOUN = { nightlife: "nightlife", cafes: "cafés", green: "parks", shopping: "shops", "old-town": "old town", international: "international area" };

const HOME_TYPES = { concrete: "apartment in a concrete building", wood: "apartment in a small wood or light-steel building", house: "house" };
const plain = (s) => String(s).normalize("NFD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/\b(station|sta|ward|city)\b\.?/g, "").replace(/-(ku|shi)\b/g, "").replace(/[^a-z0-9\u3040-\u9fff]/g, "");

export function createEngine(data) {
  const { stations, areas, listings, features, vibes } = data;
  const travel = createTravel(data);
  const regions = [...new Set(areas.map((a) => a.region))];
  const stationIndex = new Map(stations.map((s, i) => [s.name, i]));
  const wards = [...new Set(listings.map((l) => l.ward))].sort();
  const wardRegion = new Map(listings.map((l) => [l.ward, areas.find((a) => a.name === stations[stationIndex.get(l.station)].area).region]));
  const place = (l) => stations[stationIndex.get(l.station)];
  const layouts = [...new Set(listings.map((l) => l.layout))].sort((a, b) => a[0] - b[0] || a.length - b.length || (a < b ? 1 : -1));

  // ---- derived numbers ----
  const monthly = (l) => l.rent + l.management_fee;
  // First month, deposit, key money, agency fee + 10% tax, guarantor (half a month's total), lock and insurance.
  function moveIn(l) {
    const parts = {
      first_month: monthly(l),
      deposit: Math.round(l.rent * l.deposit_months),
      key_money: Math.round(l.rent * l.key_money_months),
      agency_fee_with_tax: Math.round(l.rent * l.agency_fee_months * 1.1),
      guarantor_estimate: Math.round(monthly(l) * 0.5),
      locks_and_insurance_estimate: 40000,
    };
    return { total: Object.values(parts).reduce((a, b) => a + b, 0), refundable_deposit: parts.deposit, parts };
  }
  // Front door to the destination station: the walk, waiting, trains and transfers.
  const least = (m) => Math.max(1, Math.round(m)), legs = (l, p, walk = (metres(l, p) * 1.27) / 80) => ({ walk: least(walk), bike: least((walk * 80) / 200) });
  // minutes is the quickest of train and foot; train is left out at the home's own station.
  function trip(l, dest) {
    const d = stationIndex.get(dest), own = l.station === dest, train = l.walk_minutes + (own ? 0 : travel(d)[stationIndex.get(l.station)]), walk = own ? l.walk_minutes : (metres(l, stations[d]) * 1.27) / 80, on_foot = own || (walk < 25 && walk <= train);
    return { minutes: least(on_foot ? walk : train), on_foot, ...(own ? {} : { train: least(train) }), ...legs(l, stations[d], walk) };
  }
  const commute = (l, dest) => trip(l, dest).minutes;

  // ---- how much of each thing a home has, 0 to 10 ----
  const clamp = (v) => Math.max(0, Math.min(10, v)), one = (v) => Math.round(v * 10) / 10;
  const metres = (a, b) => { const r = Math.PI / 180; return 6371000 * Math.hypot((b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), (b.lat - a.lat) * r); };
  const tagged = (v) => stations.flatMap((s, i) => (s.vibes.includes(v) ? [i] : [])), trips = new Map(), known = new Map();
  // Minutes from the front door to the closest area known for something, on foot or by train, whichever is quicker.
  function closest(l, v) {
    if (!trips.has(v)) { const at = tagged(v); trips.set(v, { at, ...travel.nearest(at), cache: new Map() }); }
    const t = trips.get(v); if (t.cache.has(l.id)) return t.cache.get(l.id);
    const i = stationIndex.get(l.station); let out = { minutes: l.walk_minutes + t.minutes[i], station: stations[t.origin[i]]?.name, on_foot: t.minutes[i] === 0 };
    for (const j of t.at) { if (j === i) continue; const m = (metres(l, stations[j]) * 1.27) / 80; if (m < 25 && m < out.minutes) out = { minutes: m, station: stations[j].name, on_foot: true }; }
    out.minutes = Math.max(1, Math.round(out.minutes)); t.cache.set(l.id, out); return out;
  }
  // Quiet starts at 10 and loses points for what is close by. Each loss fades with distance. The last step spreads
  // the scores out, so that a typical home gets about 7 and the noisiest streets get 2 or less.
  function quiet(l) {
    const n = l.nearby, fade = (d, reach) => Math.exp(-d / reach); let crowd = 0;
    for (const s of stations) { if (Math.abs(s.lat - l.lat) > 0.008 || Math.abs(s.lng - l.lng) > 0.01) continue; const size = s.vibes.includes("nightlife") ? 6 : s.vibes.includes("shopping") || s.lines.length > 3 ? 3.5 : 1.2; crowd = Math.max(crowd, size * fade(metres(l, s), 330)); }
    return clamp(10 - 4.5 * fade(n.highway_m, 90) - 2.8 * fade(n.main_road_m, 55) - 2.5 * fade(n.rail_m, 60) - crowd) ** 3 / 100;
  }
  function scores(l) {
    if (known.has(l.id)) return known.get(l.id);
    const out = {}, reachable = (v) => clamp(10 - (closest(l, v).minutes - 5) * 0.4), home = place(l).vibes; out.quiet = one(quiet(l));
    for (const v of ["nightlife", "cafes", "shopping", "old-town", "international"]) out[v] = one(reachable(v));
    const park = closest(l, "green"); out.green = one(park.on_foot ? clamp(10 - (park.minutes - 6) * 0.5) : clamp(3 - (park.minutes - 10) * 0.1));
    out.riverside = one(Math.max(clamp(10 - (l.nearby.water_m - 100) / 90), home.includes("riverside") ? clamp(9 - l.walk_minutes * 0.4) : 0));
    out.family = one(clamp((home.includes("family") ? 4.5 : 1) + 0.35 * out.quiet + 0.2 * out.green)); known.set(l.id, out); return out;
  }
  let prices; const dearer = (l) => { prices ??= listings.map(monthly).sort((a, b) => a - b); const m = monthly(l); let lo = 0, hi = prices.length; while (lo < hi) { const i = (lo + hi) >> 1; prices[i] <= m ? (lo = i + 1) : (hi = i); } return Math.floor((100 * (prices.length - lo)) / prices.length); };
  // The same facts in words, so a ranking can always be explained.
  function reason(l, k, dest) {
    const s = scores(l), n = l.nearby, road = Math.min(n.highway_m, n.main_road_m);
    if (k === "quiet") return s.quiet >= 6.5 ? `quiet spot, ${n.rail_m < 150 ? `${n.rail_m} m from the railway` + (road < 400 ? `, ${road} m from a main road` : "") : road >= 990 ? "no main road nearby" : `${road} m from a main road`}` : s.quiet >= 4.5 ? "fairly quiet" : `not very quiet, ${n.highway_m <= 80 || n.main_road_m <= 40 ? "close to a main road" : n.rail_m <= 80 ? "close to the railway" : "in a busy area"}`;
    if (k === "riverside") return n.water_m < 990 ? `${n.water_m < 20 ? "right by" : `${n.water_m} m from`} the water` : s.riverside > 4 ? "near the river" : "not near water";
    if (k === "family") return s.family >= 6 ? "family area" : "not especially a family area";
    if (NOUN[k]) { const c = closest(l, k); return `${c.minutes} min ${c.on_foot ? "walk" : "by train"} to ${c.station.replace(/ \(.*/, "")} (${NOUN[k]})`; }
    if (k === "short_commute" && dest) return `${commute(l, dest)} min to ${dest}`;
    return k === "cheap" ? (dearer(l) >= 50 ? `cheaper than ${dearer(l)}% of all homes` : "not one of the cheaper homes") : k === "spacious" ? `${l.size_m2} m²` : k === "new" ? `built ${l.year_built}` : k === "short_walk" ? `${l.walk_minutes} min to the station` : null;
  }

  // ---- argument checking, with messages a model can act on ----
  const fail = (m) => { throw new Error(m); };
  const pick = (value, options, label) => options.find((o) => plain(o) === plain(value)) ?? fail(`Unknown ${label} "${value}". Choose from: ${options.join(", ")}.`);
  function station(value) {
    const v = plain(value), exact = stations.find((s) => plain(s.name) === v || s.jp === value) ?? stations.find((s) => plain(s.name.replace(/ \(.*/, "")) === v);
    if (exact) return exact.name;
    const near = stations.filter((s) => { const n = plain(s.name); return n.includes(v) || v.includes(n) || n.slice(0, 4) === v.slice(0, 4); }).slice(0, 8).map((s) => s.name);
    return fail(`Unknown station "${value}".${near.length ? ` Did you mean: ${near.join(", ")}?` : " Use list_options with an area to see its stations."}`);
  }
  // An area can be a region, a whole city such as Yokohama, or one ward. Returns the wards it covers.
  function area(value) {
    const v = plain(value);
    const region = regions.find((r) => plain(r) === v || (r === "Tokyo 23 wards" && ["tokyo", "centraltokyo", "23wards", "tokyo23"].includes(v)));
    const hit = region ? wards.filter((w) => wardRegion.get(w) === region) : wards.filter((w) => plain(w) === v);
    if (hit.length) return hit;
    const part = wards.filter((w) => w.split(" ").slice(1).some((p) => plain(p) === v)); // "Kohoku" for "Yokohama Kohoku"
    return part.length ? part : fail(`Unknown area "${value}". Regions: ${regions.join(", ")}. Wards and cities: ${wards.join(", ")}.`);
  }
  function check(args, tool) {
    const props = TOOLS.find((t) => t.name === tool).inputSchema.properties, out = {};
    for (const [k, v] of Object.entries(args ?? {})) {
      if (v === null || v === undefined || (Array.isArray(v) && !v.length)) continue;
      const p = props[k] ?? fail(`Unknown filter "${k}". Choose from: ${Object.keys(props).join(", ")}.`);
      if (p.type === "array" ? !Array.isArray(v) : p.type === "integer" || p.type === "number" ? !(typeof v === "number" && isFinite(v)) : typeof v !== p.type)
        fail(`"${k}" must be ${p.type === "array" ? "a list" : `a ${p.type}`}.`);
      if (typeof v === "number" && v < 0) fail(`"${k}" cannot be negative.`);
      if (p.enum && !p.enum.includes(v)) fail(`"${k}" must be one of: ${p.enum.join(", ")}.`);
      if (p.items?.enum && v.some((x) => !p.items.enum.includes(x))) fail(`"${k}" can only hold: ${p.items.enum.join(", ")}.`);
      if (p.type === "object" && Array.isArray(v)) fail(`"${k}" must be an object.`);
      out[k] = v;
    }
    for (const [k, keys, low, high, what] of [["close_to", ["riverside", ...Object.keys(NOUN)], 1, 120, "minutes"], ["prefer", [...vibes, ...EXTRA], 1, 5, "a weight"]]) if (out[k]) {
      const e = Object.entries(out[k]).filter(([, v]) => v !== null && v !== 0); if (!e.length) { delete out[k]; continue; }
      for (const [w, v] of e) { if (!keys.includes(w)) fail(`"${k}" does not know "${w}". Choose from: ${keys.join(", ")}.`); if (!(typeof v === "number" && v >= low && v <= high)) fail(`"${k}.${w}" must be ${what} from ${low} to ${high}.`); }
      out[k] = Object.fromEntries(e);
    }
    if (out.stations) out.stations = out.stations.map(station);
    if (out.vibes) out.vibes = out.vibes.map((s) => pick(s, vibes, "vibe"));
    if (out.layouts) out.layouts = out.layouts.map((s) => pick(s, layouts, "layout"));
    if (out.features) out.features = out.features.map((s) => pick(s, features, "feature"));
    if (out.commute_to) out.commute_to = station(out.commute_to);
    return out;
  }

  // ---- places on the map ----
  const lngLat = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
  const km = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r); return 6371 * Math.hypot(x, (b.lat - a.lat) * r); };
  // Counts how many edges of the shape lie to the right of the point: odd means inside.
  const within = (shape, { lng, lat }) => { let c = false; for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) { const [ax, ay] = shape[i], [bx, by] = shape[j]; if (ay > lat !== by > lat && lng < ((bx - ax) * (lat - ay)) / (by - ay) + ax) c = !c; } return c; };
  function checkPlaces(a) {
    if (a.map_area && !(a.map_area.length === 4 && a.map_area.every(Number.isFinite) && a.map_area[0] < a.map_area[2] && a.map_area[1] < a.map_area[3])) fail('"map_area" must be [west, south, east, north] in degrees, such as [139.69, 35.65, 139.72, 35.67].');
    if (a.map_shape && !(a.map_shape.length >= 3 && a.map_shape.every(lngLat))) fail('"map_shape" must be at least 3 corner points, each [longitude, latitude].');
    if (a.near) {
      const n = a.near;
      if (Array.isArray(n) || !lngLat([n.lng, n.lat])) fail('"near" needs "lat" and "lng" in degrees, such as {"lat": 35.7148, "lng": 139.7737, "km": 1, "place": "Ueno Park"}.');
      a.near = { ...n, km: n.km ?? 1 }; if (!(a.near.km > 0 && a.near.km <= 50)) fail('"near.km" must be between 0 and 50.');
    }
  }

  // ---- filters: one test each, so an empty search can say which one to loosen ----
  const FILTERS = {
    areas: (l, v, a, x) => x.wards.has(l.ward),
    stations: (l, v) => v.includes(l.station),
    map_area: (l, [w, s, e, n]) => l.lng >= w && l.lng <= e && l.lat >= s && l.lat <= n,
    map_shape: (l, v) => within(v, l),
    near: (l, v) => km(l, v) <= v.km,
    vibes: (l, v) => v.every((x) => scores(l)[x] >= 6),
    close_to: (l, v) => Object.entries(v).every(([k, m]) => (k === "riverside" ? (l.nearby.water_m < 990 ? (l.nearby.water_m * 1.27) / 80 : Infinity) : closest(l, k).minutes) <= m), // water 990 m away means "that far or more", which is not near
    home_types: (l, v) => v.includes(l.home_type),
    two_floors: (l, v) => (l.floors_inside > 1) === v,
    max_monthly: (l, v) => monthly(l) <= v,
    min_monthly: (l, v) => monthly(l) >= v,
    max_move_in_cost: (l, v) => moveIn(l).total <= v,
    min_bedrooms: (l, v) => l.bedrooms >= v,
    max_bedrooms: (l, v) => l.bedrooms <= v,
    min_size_m2: (l, v) => l.size_m2 >= v,
    max_floor: (l, v) => l.floor <= v,
    layouts: (l, v) => v.includes(l.layout),
    max_walk_minutes: (l, v) => l.walk_minutes <= v,
    max_commute_minutes: (l, v, a) => commute(l, a.commute_to) <= v,
    no_key_money: (l, v) => !v || l.key_money_months === 0,
    no_deposit: (l, v) => !v || l.deposit_months === 0,
    pet: (l, v) => (v === "cat" ? /cat/ : /dog/).test(l.pets),
    parking: (l, v) => !v || l.parking !== "none",
    furnished: (l, v) => l.furnished === v,
    features: (l, v) => v.every((x) => l.features.includes(x)),
    built_since: (l, v) => l.year_built >= v,
    available_by: (l, v) => l.available_from <= v,
  };

  // Fit, 0 to 100: a weighted average, pulled toward the weakest point so that one great score can't hide a poor one.
  function fitter(prefer, passed, dest) {
    const rank = (f) => { const v = passed.map(f).sort((a, b) => a - b); return (l) => { let lo = 0, hi = v.length; const x = f(l); while (lo < hi) { const m = (lo + hi) >> 1; v[m] < x ? (lo = m + 1) : (hi = m); } return v.length < 2 ? 5 : (10 * lo) / (v.length - 1); }; };
    const own = { cheap: rank((l) => -monthly(l)), spacious: rank((l) => l.size_m2), new: (l) => clamp((l.year_built - 1980) / 4.5), short_walk: (l) => clamp(10 - (l.walk_minutes - 1) * 0.6), short_commute: (l) => clamp(10 - (commute(l, dest) - 10) * 0.2) };
    const keys = Object.entries(prefer), sum = keys.reduce((a, [, w]) => a + w, 0), top = Math.max(...keys.map(([, w]) => w));
    const parts = (l) => keys.map(([k, w]) => [k, own[k] ? own[k](l) : scores(l)[k], w]); // what the score is made of: the thing, how it did out of 10, its weight
    const fit = (l) => { let avg = 0, low = 10; for (const [, s, w] of parts(l)) { avg += (s * w) / sum; low = Math.min(low, 10 - ((10 - s) * w) / top); } return Math.round(6.5 * avg + 3.5 * low); };
    return Object.assign(fit, { parts });
  }
  const asked = (a) => [...new Set([...Object.entries(a.prefer ?? {}).sort((x, y) => y[1] - x[1]).map(([k]) => k), ...Object.keys(a.close_to ?? {})])].concat(a.vibes ?? []).filter((k, i, v) => v.indexOf(k) === i);
  // One line for each fact. Two things found at the same place share a line: "5 min walk to Sendagi (old town, cafés)".
  const reasons = (l, keys, dest) => { const out = []; for (const k of keys) { const r = reason(l, k, dest); if (!r) continue; const m = NOUN[k] && r.match(/^(.*) \((.*)\)$/), i = m ? out.findIndex((x) => x.startsWith(`${m[1]} (`)) : -1; i < 0 ? out.push(r) : (out[i] = `${out[i].slice(0, -1)}, ${m[2]})`); } return out; };
  const because = (l, a) => reasons(l, asked(a), a.commute_to);

  function summary(l, dest, a = {}, fit) {
    return {
      id: l.id, building: l.building, home_type: HOME_TYPES[l.home_type], area: l.ward, station: l.station, walk_minutes: l.walk_minutes, lat: l.lat, lng: l.lng,
      monthly_total: monthly(l), layout: l.layout, bedrooms: l.bedrooms, size_m2: l.size_m2, ...(l.floors_inside > 1 ? { floors_inside: l.floors_inside } : {}),
      move_in_cost: moveIn(l).total, key_money_months: l.key_money_months, deposit_months: l.deposit_months,
      pets: l.pets, parking: l.parking, ...(l.parking_fee ? { parking_fee: l.parking_fee } : {}), furnished: l.furnished, year_built: l.year_built, features: l.features,
      scores: Object.fromEntries(Object.entries(scores(l)).map(([k, v]) => [k, Math.round(v)])), available_from: l.available_from,
      ...(fit === undefined ? {} : { fit }), ...(a.prefer || a.close_to || a.vibes ? { why: because(l, a) } : {}),
      ...(dest ? { commute: (({ minutes, walk, bike }) => ({ to: dest, minutes, walk_minutes: walk, bike_minutes: bike }))(trip(l, dest)) } : {}),
      ...(a.near ? { near: (({ walk, bike }) => ({ to: a.near.place ?? "the point given", km: one(km(l, a.near)), walk_minutes: walk, bike_minutes: bike }))(legs(l, a.near)) } : {}),
    };
  }

  // Shared by the tool (20 results at most) and the web page (as many as it wants to draw).
  function match(raw, every = false) {
    const a = check(raw, "search_listings");
    if (a.max_commute_minutes !== undefined && !a.commute_to) fail('"max_commute_minutes" needs "commute_to", which can be any station.');
    if (a.available_by && !/^\d{4}-\d\d-\d\d$/.test(a.available_by)) fail('"available_by" must be a date like 2027-01-15.');
    checkPlaces(a);
    const extra = { wards: new Set((a.areas ?? []).flatMap(area)) };
    const active = Object.keys(a).filter((k) => FILTERS[k]);
    const passes = (l, skip) => active.every((k) => k === skip || FILTERS[k](l, a[k], a, extra));
    const passed = listings.filter((l) => passes(l)); let hits = passed, fits = null, parts;

    // "Best value": rent per m2, size and travel time, each scored against the other matches.
    const dest = a.commute_to;
    const range = (f) => { const v = passed.map(f), lo = Math.min(...v), hi = Math.max(...v); return (l) => (hi === lo ? 0.5 : (f(l) - lo) / (hi - lo)); };
    const perM2 = range((l) => monthly(l) / l.size_m2), size = range((l) => l.size_m2), time = range((l) => (dest ? commute(l, dest) : l.walk_minutes));
    const sort = a.sort ?? (a.prefer ? "best_fit" : "best_value");
    if ((sort === "commute" || a.prefer?.short_commute) && !dest) fail('Ranking by commute needs "commute_to".');
    if (sort === "best_fit" && !a.prefer) fail('Sorting by "best_fit" needs "prefer".');
    const value = (l) => 0.45 * perM2(l) - 0.25 * size(l) + 0.3 * time(l);
    // With preferences, the homes that fit well are the answer: everything from 65 up, and never fewer than the best dozen.
    if (a.prefer && passed.length) { const f = fitter(a.prefer, passed, dest); parts = f.parts; fits = new Map(passed.map((l) => [l.id, f(l)])); const cut = Math.min(65, [...fits.values()].sort((x, y) => y - x)[Math.min(11, passed.length - 1)]); if (!every) hits = passed.filter((l) => fits.get(l.id) >= cut); else hits = [...passed]; }
    const key = { best_fit: (l) => -fits?.get(l.id) + 0.9 * value(l), best_value: value, monthly_low: monthly, move_in_low: (l) => moveIn(l).total, size_large: (l) => -l.size_m2, newest: (l) => -l.year_built, commute: (l) => commute(l, dest), monthly_high: (l) => -monthly(l), walk_short: (l) => l.walk_minutes }[sort];
    // Homes that tie, such as all those 3 minutes from a station, go by how good they are otherwise.
    const order = new Map(hits.map((l) => [l, [key(l), (fits ? -fits.get(l.id) : 0) + 0.9 * value(l)]]));
    hits.sort((x, y) => { const p = order.get(x), q = order.get(y); return p[0] - q[0] || p[1] - q[1] || x.id.localeCompare(y.id); });
    let loosen;
    if (passed.length < 3 && active.length) loosen = active
      .map((k) => ({ drop: k, was: a[k], matches_without_it: listings.filter((l) => passes(l, k)).length }))
      .filter((x) => x.matches_without_it > passed.length)
      .sort((x, y) => y.matches_without_it - x.matches_without_it).slice(0, 4);
    return { a, hits, passed: passed.length, fits, parts, good: fits ? hits.filter((l) => fits.get(l.id) >= 65).length : null, sort, dest, loosen };
  }
  function search(raw) {
    const { a, hits, passed, fits, good, sort, dest, loosen } = match(raw), limit = Math.max(1, Math.min(20, Math.round(a.limit ?? 6)));
    return { total_matches: passed, ...(fits ? { good_fits: good } : {}), showing: Math.min(limit, hits.length), sorted_by: sort, results: hits.slice(0, limit).map((l) => summary(l, dest, a, fits?.get(l.id))), ...(loosen ? { loosen_one_filter: loosen } : {}) };
  }

  const byId = new Map(listings.map((l) => [l.id, l]));
  const find = (id) => byId.get(String(id).toUpperCase().trim()) ?? fail(`No listing "${id}". IDs look like ${listings[0].id} and come from search_listings.`);

  const AROUND = ["quiet", "riverside", ...Object.keys(NOUN)];
  function get(raw) {
    const a = check(raw, "get_listing");
    if (!a.id) fail('"id" is required.');
    const l = find(a.id), s = place(l);
    return {
      ...l, home_type: HOME_TYPES[l.home_type], area: l.ward, monthly_total: monthly(l), move_in: moveIn(l), lines: s.lines, scores: scores(l),
      surroundings: reasons(l, AROUND),
      commute_minutes: Object.fromEntries([...data.hubs, ...(a.commute_to && !data.hubs.includes(a.commute_to) ? [a.commute_to] : [])].map((h) => [h, commute(l, h)])),
      ...(a.commute_to ? { walk_and_bike: (({ walk, bike }) => ({ to: a.commute_to, walk_minutes: walk, bike_minutes: bike }))(trip(l, a.commute_to)) } : {}),
    };
  }

  function compare(raw) {
    const a = check(raw, "compare_listings");
    const ids = [...new Set(a.ids ?? [])];
    if (ids.length < 2 || ids.length > 5) fail('"ids" needs 2 to 5 different listings.');
    const ls = ids.map(find), dest = a.commute_to;
    const months = a.stay_months ?? 24;
    if (months < 1) fail('"stay_months" must be at least 1.');
    // Real monthly cost: everything paid that does not come back, spread over the stay.
    const effective = (l) => { const m = moveIn(l); return Math.round((m.total - m.refundable_deposit + monthly(l) * (months - 1)) / months); };
    const rows = ls.map((l) => ({ ...summary(l, dest), rent_per_m2: Math.round(monthly(l) / l.size_m2), stay_months: months, effective_monthly_cost: effective(l) }));
    const best = (f) => rows.reduce((x, y) => (f(y) < f(x) ? y : x)).id;
    return {
      listings: rows,
      winners: {
        lowest_effective_monthly_cost: best((r) => r.effective_monthly_cost), lowest_move_in_cost: best((r) => r.move_in_cost),
        largest: best((r) => -r.size_m2), newest: best((r) => -r.year_built), shortest_walk: best((r) => r.walk_minutes),
        ...(dest ? { shortest_commute: best((r) => r.commute.minutes) } : {}),
      },
      note: "Effective monthly cost assumes the deposit comes back in full and there are no renewal fees.",
    };
  }

  const median = (v) => { const s = [...v].sort((x, y) => x - y); return s[s.length >> 1]; };
  function options(raw) {
    const a = check(raw, "list_options");
    if (a.area) {
      const inside = new Set(area(a.area)), names = new Map();
      for (const l of listings) if (inside.has(l.ward)) names.set(l.station, (names.get(l.station) ?? 0) + 1);
      const all = [...names].sort((x, y) => y[1] - x[1]);
      return { area: a.area, stations: all.slice(0, 60).map(([name, homes]) => { const s = stations[stationIndex.get(name)]; return { name, area: s.ward, homes, lines: s.lines, vibes: s.vibes }; }), ...(all.length > 60 ? { stations_not_shown: all.length - 60, tip: "Ask for one ward or city to see all of its stations" } : {}) };
    }
    const groups = Object.fromEntries(regions.map((r) => [r, wards.filter((w) => wardRegion.get(w) === r).map((w) => { const ls = listings.filter((l) => l.ward === w); return { area: w, homes: ls.length, median_yen_per_m2: Math.round(median(ls.map((l) => monthly(l) / l.size_m2))) }; })]));
    return {
      listings: listings.length, regions: groups, vibes, features, home_types: HOME_TYPES,
      commute_to: "Any station on the Greater Tokyo rail network", monthly_total_range: [Math.min(...listings.map(monthly)), Math.max(...listings.map(monthly))], layouts, note: data.note,
    };
  }

  const run = { search_listings: search, get_listing: get, compare_listings: compare, list_options: options };
  return { call: (name, args) => (run[name] ?? fail(`Unknown tool "${name}".`))(args), get, match, summary, scores, because, around: (l, a) => reasons(l, AROUND.filter((k) => !asked(a).includes(k))), station, commute, trip, legs, layouts, reach: (name) => travel(stationIndex.get(name)), monthly, moveIn, regions, wards, wardRegion };
}

const list = (description, values) => ({ type: "array", items: { type: "string", ...(values ? { enum: values } : {}) }, description });
const int = (description) => ({ type: "integer", description });
const DEST = "Any station. For a workplace, use its nearest one";

export const TOOLS = [
  {
    name: "search_listings",
    description: "Search about 1,500 made-up rental listings across Greater Tokyo, from the 23 wards out to Yokohama, Kawasaki, Saitama, Chiba and the western cities. Turn firm requirements into filters and wishes into prefer; leave out anything they did not ask for. Money is in yen per month and includes the management fee. If fewer than 3 homes match, the result says which single filter to loosen and how many homes that would open up.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        areas: list("Any of: a region (Tokyo 23 wards, Western Tokyo, Yokohama, Kawasaki, Saitama, Chiba), a ward or city (Meguro, Urayasu), or another city's ward (Yokohama Naka)"),
        stations: list("Any of these nearest stations"),
        map_area: { type: "array", items: { type: "number" }, description: "Inside this box: [west, south, east, north] in degrees" },
        near: { type: "object", required: ["lat", "lng"], properties: { lat: { type: "number" }, lng: { type: "number" }, km: { type: "number", description: "Default 1" }, place: { type: "string", description: "Its name" } }, description: "Around a landmark that is not a station (park, office, school). Use coordinates you are sure of. 1 km is 16 min on foot, 6 by bike" },
        map_shape: { type: "array", items: { type: "array", items: { type: "number" } }, description: "Inside a drawn shape: its corners, each [longitude, latitude]" },
        vibes: list("Must score 6 of 10 or more on all of: quiet, nightlife, cafes, green, riverside, family, shopping, old-town, international. For firm needs; otherwise use prefer"),
        close_to: { type: "object", description: "At most this many minutes, door to door, from an area known for it, e.g. {\"nightlife\": 20}. Keys: nightlife, cafes, green, riverside, shopping, old-town, international" },
        prefer: { type: "object", description: "Ranks homes by fit and rules none out. What matters, 1 (nice) to 5 (most), e.g. {\"quiet\": 5, \"cafes\": 2}. Keys: any vibe, cheap, spacious, new, short_commute, short_walk" },
        home_types: list("concrete: apartment in a concrete building. wood: in a small wood one, usually cheaper", ["concrete", "wood", "house"]),
        two_floors: { type: "boolean", description: "Has an upstairs" },
        max_monthly: int("Rent plus management fee, yen a month"),
        min_monthly: int("Same, lowest"),
        max_move_in_cost: int("Most to pay up front, in yen"),
        min_bedrooms: int("0 is a studio"),
        max_bedrooms: int("With min_bedrooms for an exact number"),
        min_size_m2: { type: "number", description: "Smallest floor area" },
        layouts: list("Any of: 1R, 1K, 1DK, 1LDK, 2LDK, 3LDK, 4LDK"),
        max_floor: int("1 is the ground floor"),
        max_walk_minutes: int("To the nearest station"),
        commute_to: { type: "string", description: DEST },
        max_commute_minutes: int("Door to station"),
        no_key_money: { type: "boolean" },
        no_deposit: { type: "boolean" },
        pet: { type: "string", enum: ["cat", "dog"] },
        parking: { type: "boolean", description: "Has a space, included or for a fee" },
        furnished: { type: "boolean" },
        features: list("All of: balcony, auto-lock, elevator, delivery box, bath dryer, separate bath and toilet, floor heating, bike parking, corner unit, walk-in closet, home office nook, fibre internet, south-facing, top floor, garden, sea or river view"),
        built_since: int("Earliest year. 1982 on follows the newer earthquake code"),
        available_by: { type: "string", description: "YYYY-MM-DD" },
        sort: { type: "string", enum: ["best_fit", "best_value", "monthly_low", "monthly_high", "move_in_low", "size_large", "newest", "walk_short", "commute"], description: "Default best_fit with prefer, else best_value (price per m2, size, travel time)" },
        limit: { type: "integer", minimum: 1, maximum: 20, description: "Default 6" },
      },
    },
  },
  {
    name: "get_listing",
    description: "Everything about one listing: fees, an itemised move-in cost, features, and travel time to the main hubs.",
    inputSchema: { type: "object", additionalProperties: false, required: ["id"], properties: { id: { type: "string", description: "Listing ID such as TR-1001" }, commute_to: { type: "string", description: "Also give the travel time to this station, by train, on foot and by bike" } } },
  },
  {
    name: "compare_listings",
    description: "Compare 2 to 5 listings side by side, including the real monthly cost once one-off fees are spread over the stay.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["ids"],
      properties: { ids: list("2 to 5 listing IDs"), commute_to: { type: "string", description: DEST }, stay_months: { type: "integer", minimum: 1, description: "How long they plan to stay. Default 24" } },
    },
  },
  {
    name: "list_options",
    description: "The regions, wards and cities that can be searched, with how many homes each has and its typical price per square metre, plus vibes and features. Give an area to get its stations instead.",
    inputSchema: { type: "object", additionalProperties: false, properties: { area: { type: "string", description: "A region, city or ward. Lists the stations there" } } },
  },
];
