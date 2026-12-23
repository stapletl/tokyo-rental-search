// Run after generate.js. A home belongs to the station it is really closest to on foot, so that the walk on its
// card is the shortest one. Homes keep their station when the closer one is across a region border.
import { readFileSync, writeFileSync } from "node:fs";

const at = (f) => new URL(f, import.meta.url),
  region = JSON.parse(readFileSync(at("../../data/region.json"), "utf8")),
  homes = JSON.parse(readFileSync(at("../../data/listings.json"), "utf8"));
const byName = new Map(region.stations.map((s) => [s.name, s])),
  regionOf = new Map(region.areas.map((a) => [a.name, a.region])),
  RAD = Math.PI / 180;
const walk = (a, b) => (6371000 * Math.hypot((b.lng - a.lng) * RAD * Math.cos(((a.lat + b.lat) / 2) * RAD), (b.lat - a.lat) * RAD) * 1.27) / 80;
let moved = 0;
for (const h of homes) {
  const [best, minutes] = region.stations.map((s) => [s, walk(h, s)]).reduce((a, b) => (b[1] < a[1] ? b : a));
  if (best.name === h.station || h.walk_minutes - minutes < 1.5 || regionOf.get(best.area) !== regionOf.get(byName.get(h.station).area)) continue;
  h.station = best.name;
  h.walk_minutes = Math.max(1, Math.round(minutes));
  moved++;
}
writeFileSync(at("../../data/listings.json"), "[\n" + homes.map((h) => JSON.stringify(h)).join(",\n") + "\n]\n");
console.log(`${moved} homes given their closest station`);
