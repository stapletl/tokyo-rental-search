// Builds data/model.json: stations, the rail network, how many homes each station should get, and local prices.
// Needs the internet. You only need to run it to change the region or refresh the station list.
// Stations: github.com/Seo-4d696b75/station_database (CC BY-SA 4.0, see docs/data-license.md).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createTravel } from "../../src/domain/engine/index.ts";
import { AREAS, pool, TOTALS } from "./data/areas.js";
import { EXPRESS, LINES, NAMES, NO_HOMES, pace, THROUGH, VIBES } from "./data/rail.js";

const cache = new URL("./data/cache/", import.meta.url);
mkdirSync(cache, { recursive: true });
async function load(path) {
  const f = new URL(path.replaceAll("/", "_"), cache);
  if (!existsSync(f)) {
    const r = await fetch("https://raw.githubusercontent.com/Seo-4d696b75/station_database/main/out/main/" + path);
    if (!r.ok) throw new Error(path + " " + r.status);
    writeFileSync(f, await r.text());
  }
  return JSON.parse(readFileSync(f, "utf8"));
}
const km = (a, b) => {
  const k = Math.PI / 180,
    x = (b.lng - a.lng) * k * Math.cos(((a.lat + b.lat) / 2) * k),
    y = (b.lat - a.lat) * k;
  return 6371 * Math.hypot(x, y);
};

// ---- English station names from their kana ----
const KANA = Object.fromEntries(
  "あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo"
    .split(" ")
    .map((s) => [s[0], s.slice(1)]),
);
function roman(kana) {
  const h = kana.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[ー・（）()\s]/g, "");
  let o = "";
  for (let i = 0; i < h.length; i++) {
    const c = h[i],
      n = h[i + 1];
    if (c === "っ") {
      const r = KANA[h[i + 1]] ?? "";
      o += r.startsWith("ch") ? "t" : (r[0] ?? "");
      continue;
    }
    let r = KANA[c] ?? "";
    if ("ゃゅょ".includes(n)) {
      r = r.replace(/i$/, "") + (/^(sh|ch|j)/.test(r) ? "" : "y") + { ゃ: "a", ゅ: "u", ょ: "o" }[n];
      i++;
    }
    o += r;
  }
  return o
    .replace(/ou|oo/g, "o")
    .replace(/uu/g, "u")
    .replace(/n(?=[bmp])/g, "m");
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const PRE = [
  ["武蔵", "むさし"],
  ["新", "しん"],
  ["東", "ひがし"],
  ["西", "にし"],
  ["南", "みなみ"],
  ["北", "きた"],
  ["京成", "けいせい"],
  ["京急", "けいきゅう"],
  ["京王", "けいおう"],
  ["小田急", "おだきゅう"],
  ["西武", "せいぶ"],
  ["東武", "とうぶ"],
  ["上", null],
  ["相模", "さがみ"],
];
const POST = [
  ["公園", "こうえん", "koen"],
  ["大学", "だいがく", "daigaku"],
  ["学園前", "がくえんまえ", "gakuen-mae"],
  ["前", "まえ", "mae"],
  ["一丁目", "いっちょうめ", "itchome"],
  ["二丁目", "にちょうめ", "nichome"],
  ["三丁目", "さんちょうめ", "sanchome"],
  ["四丁目", "よんちょうめ", "yonchome"],
  ["五丁目", "ごちょうめ", "gochome"],
  ["中央", "ちゅうおう", "chuo"],
];
function english(kanji, kana) {
  if (NAMES[kanji]) return NAMES[kanji];
  let k = kana,
    pre = "",
    post = "",
    j = kanji;
  for (const [a, b] of PRE)
    if (b && j.startsWith(a) && k.startsWith(b) && j.length > a.length + (b.length < 3 ? 1 : 0)) {
      pre = cap(roman(b)) + "-";
      k = k.slice(b.length);
      j = j.slice(a.length);
      break;
    }
  for (const [a, b, c] of POST)
    if (j.endsWith(a) && k.endsWith(b) && j.length > a.length) {
      post = "-" + c;
      k = k.slice(0, -b.length);
      break;
    }
  return pre + cap(roman(k)) + post;
}

// ---- stations and lines ----
const clean = (s) => s.original_name.replace(/\(.*?\)|（.*?）|〈.*?〉/g, "");
const PREF = { 11: "埼玉県", 12: "千葉県", 13: "東京都", 14: "神奈川県" };
const CENTER = { lat: 35.6812, lng: 139.7671 };
const WARDS = {
  西区: "Nishi",
  北区: "Kita",
  大宮区: "Omiya",
  見沼区: "Minuma",
  中央区: "Chuo",
  桜区: "Sakura",
  浦和区: "Urawa",
  南区: "Minami",
  緑区: "Midori",
  岩槻区: "Iwatsuki",
};
const byJp = new Map(AREAS.map((a) => [a.jp, a]));
const raw = (await load("station.json")).filter((s) => PREF[s.prefecture] && !s.closed && km(s, CENTER) < 52);
const stations = [],
  index = new Map();
for (const s of raw) {
  const addr = s.address.replace(PREF[s.prefecture], "");
  const area = AREAS.find((a) => addr.startsWith(a.jp) && !(s.prefecture === 14 && !/^(横浜|川崎)/.test(a.jp)));
  const city = area?.jp === "さいたま市" ? addr.slice(5).match(/^.+?区/)?.[0] : null;
  const sub = city ? WARDS[city] : null;
  index.set(s.code, stations.length);
  stations.push({
    jp: clean(s),
    kana: s.name_kana.replace(/\(.*?\)|（.*?）/g, ""),
    lat: s.lat,
    lng: s.lng,
    area,
    ward: area ? (sub ? `Saitama ${sub}` : area.name) : null,
    wardJp: area ? (sub ? area.jp + city : area.jp) : null,
    lines: [],
  });
}
// Different stations can share a name (Asakusa, Waseda): keep names unique by adding the line.
const services = [];
for (const [code, name] of Object.entries(LINES)) {
  const stops = (await load(`line/${code}.json`)).station_list.filter((s) => !s.closed).map((s) => index.get(s.code));
  let run = [];
  const flush = () => {
    if (run.length > 1) services.push({ code: +code, name, stops: run });
    run = [];
  };
  for (const i of stops) i === undefined ? flush() : run.push(i);
  flush();
}
for (const s of services) for (const i of s.stops) if (!stations[i].lines.includes(s.name)) stations[i].lines.push(s.name);
for (const [code, name, list] of EXPRESS) {
  const on = services.filter((s) => s.code === code && !s.express).flatMap((s) => s.stops);
  const stops = list
    .split(" ")
    .map((n) => {
      const i = on.find((k) => stations[k].jp === n);
      if (i === undefined) console.warn("express stop not found:", name, n);
      return i;
    })
    .filter((i) => i !== undefined);
  services.push({ code, name, stops, express: true });
}
for (const s of services) {
  const local = services.find((x) => x.code === s.code && !x.express && s.stops.every((i) => x.stops.includes(i))) ?? s,
    [v, stop] = pace(s.code);
  s.mins = s.stops.slice(1).map((b, i) => {
    const p = local.stops.indexOf(s.stops[i]),
      q = local.stops.indexOf(b),
      path = local.stops.slice(Math.min(p, q), Math.max(p, q) + 1);
    const d = path.slice(1).reduce((t, x, n) => t + km(stations[path[n]], stations[x]), 0) * 1.06;
    return +((d / (s.express ? 78 : v)) * 60 + stop + (s.express ? 0.25 : 0)).toFixed(1);
  });
}
// Short walks between stations with different names, such as Tokyo and Otemachi.
const walks = [];
stations.forEach((a, i) =>
  stations.forEach((b, j) => {
    if (j > i) {
      const d = km(a, b) * 1000;
      if (d < 380) walks.push([i, j, Math.round(d / 70 + 2)]);
    }
  }),
);
stations.forEach((s) => {
  s.name = english(s.jp, s.kana);
});
const taken = new Set(); // where names clash, the station with the most lines keeps the plain one
for (const s of [...stations].sort((a, b) => b.lines.length + (b.area ? 0.5 : 0) - a.lines.length - (a.area ? 0.5 : 0))) {
  if (taken.has(s.name)) s.name += ` (${s.lines[0] ?? s.ward})`;
  taken.add(s.name);
}

const through = THROUGH.filter(([a, b]) => a !== b);
const network = { services: services.map(({ code, stops, mins, express }) => ({ code, stops, mins, ...(express ? { express: 1 } : {}) })), walks, through };
const travel = createTravel({ network, stations });

// ---- how central each station is ----
const HUBS = ["東京", "新宿", "渋谷", "池袋", "品川"];
const to = HUBS.map((h) => travel(stations.findIndex((s) => s.jp === h)));
stations.forEach((s, i) => {
  const t = to.map((d) => d[i]);
  s.central = 0.5 * Math.min(...t) + 0.5 * (t.reduce((a, b) => a + b, 0) / t.length);
});

// ---- people within walking distance: grid cells go to their nearest station, fading with distance ----
const CELL = 0.12,
  grid = new Map(),
  key = (x, y) => `${Math.floor(x / 1.5)},${Math.floor(y / 1.5)}`;
const xy = stations.map((s) => [(s.lng - CENTER.lng) * 90.4, (s.lat - CENTER.lat) * 110.9]);
xy.forEach(([x, y], i) => {
  const k = key(x, y);
  grid.set(k, [...(grid.get(k) ?? []), i]);
});
const catchment = new Float64Array(stations.length);
for (let x = -52; x < 52; x += CELL)
  for (let y = -52; y < 52; y += CELL) {
    let best = 1.5,
      who = -1;
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++)
        for (const i of grid.get(key(x + a * 1.5, y + b * 1.5)) ?? []) {
          const d = Math.hypot(xy[i][0] - x, xy[i][1] - y);
          if (d < best) {
            best = d;
            who = i;
          }
        }
    if (who >= 0) catchment[who] += CELL * CELL * Math.exp(-best / 0.75);
  }
const expressStops = new Set(services.filter((s) => s.express).flatMap((s) => s.stops));
stations.forEach((s, i) => {
  s.weight = !s.area || !s.lines.length || NO_HOMES.includes(s.jp) ? 0 : catchment[i] * s.area.density * Math.min(3, s.lines.length) ** 0.4 * (expressStops.has(i) ? 1.2 : 1);
});

// ---- leasing volume, price and size per area ----
const avg = (a, f) => {
  const w = stations.filter((s) => s.area === a && s.weight);
  return w.reduce((t, s) => t + s.weight * f(s), 0) / w.reduce((t, s) => t + s.weight, 0);
};
for (const a of AREAS) a.central = avg(a, (s) => s.central) || 55; // Musashimurayama has no station at all
const known = AREAS.filter((a) => a.concrete);
const fit = (f) => {
  const x = known.map((a) => Math.log(a.central)),
    y = known.map(f),
    w = known.map((a) => a.pop),
    W = w.reduce((p, q) => p + q);
  const mx = x.reduce((p, v, i) => p + v * w[i], 0) / W,
    my = y.reduce((p, v, i) => p + v * w[i], 0) / W;
  const b = x.reduce((p, v, i) => p + w[i] * (v - mx) * (y[i] - my), 0) / x.reduce((p, v, i) => p + w[i] * (v - mx) ** 2, 0);
  return Object.assign((t) => my + b * (Math.log(t) - mx), { b });
};
const curve = {};
for (const type of ["concrete", "wood"])
  curve[type] = { rate: fit((a) => Math.log(pool(a[type]).n / a.pop)), yen: fit((a) => Math.log(pool(a[type]).yen)), m2: fit((a) => Math.log(pool(a[type]).m2)) };
for (const a of known) for (const type of ["concrete", "wood"]) a[type] = pool(a[type]);
for (const [region, total] of Object.entries(TOTALS)) {
  const inside = AREAS.filter((a) => a.region === region),
    far = { pop: total.pop - inside.reduce((t, a) => t + a.pop, 0), central: 85 };
  for (const type of ["concrete", "wood"]) {
    const all = [...inside, far],
      sum = pool(total[type]),
      c = curve[type];
    // Prices flatten out in the suburbs, so the curve fitted on the wards is softened, and used for both building types.
    const soft = (f) => (t) => 0.7 * f(t),
      yen = soft(curve.concrete.yen),
      m2 = soft(c.m2);
    const n = all.map((a) => a.pop * Math.exp(c.rate(a.central))),
      N = n.reduce((p, q) => p + q);
    const scale = (f, target) => target / all.reduce((t, a, i) => t + (n[i] / N) * Math.exp(f(a.central)), 0),
      ky = scale(yen, sum.yen),
      km2 = scale(m2, sum.m2);
    inside.forEach((a, i) => {
      a[type] = { n: (sum.n * n[i]) / N, yen: ky * Math.exp(yen(a.central)), m2: km2 * Math.exp(m2(a.central)) };
    });
  }
}
const slope = curve.concrete.yen.b;
console.log("price per m2 falls by", (100 * (1 - 1.1 ** slope)).toFixed(1) + "% for every 10% more travel time to the center");

// ---- what each area feels like ----
const known2 = Object.fromEntries(Object.entries(VIBES).map(([k, v]) => [k, new Set(v.split(" "))]));
for (const s of stations) {
  s.vibes = Object.keys(known2).filter((k) => known2[k].has(s.jp)); // places with no homes, such as Ginza, still count as somewhere to be close to
  if (!s.weight) continue;
  if (
    s.area.concrete.m2 > 37 ||
    [
      "豊洲",
      "武蔵小山",
      "二子玉川",
      "学芸大学",
      "茗荷谷",
      "武蔵小杉",
      "経堂",
      "成城学園前",
      "石神井公園",
      "大泉学園",
      "光が丘",
      "三鷹",
      "笹塚",
      "自由が丘",
      "白金高輪",
      "武蔵境",
      "吉祥寺",
      "用賀",
      "桜新町",
    ].includes(s.jp)
  )
    s.vibes.push("family");
}

const out = {
  areas: AREAS.map((a) => ({ name: a.name, region: a.region, pop: a.pop, density: a.density, central: +a.central.toFixed(1), concrete: round(a.concrete), wood: round(a.wood) })),
  wards: Object.fromEntries(stations.filter((s) => s.ward).map((s) => [s.ward, s.wardJp])),
  slope: +slope.toFixed(5),
  stations: stations.map((s) => ({
    name: s.name,
    jp: s.jp,
    lat: +s.lat.toFixed(4),
    lng: +s.lng.toFixed(4),
    lines: s.lines,
    central: +s.central.toFixed(1),
    ...(s.area ? { area: s.area.name, ward: s.ward } : {}),
    ...(s.weight ? { weight: Math.round(s.weight) } : {}),
    vibes: s.vibes,
  })),
  network,
};
function round(p) {
  return { n: Math.round(p.n), m2: +p.m2.toFixed(1), yen: Math.round(p.yen) };
}
writeFileSync(new URL("./data/model.json", import.meta.url), JSON.stringify(out));
console.log(stations.length, "stations,", stations.filter((s) => s.weight).length, "with homes,", services.length, "services");
