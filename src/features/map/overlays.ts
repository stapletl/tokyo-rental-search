// What lies over the ground, as GeoJSON for MapLibre: rail, names, rents by area, travel times and the chosen place.

import type { Feature, FeatureCollection, Geometry, Position } from "geojson";
import type { Engine, Options, Point, Region, SearchArgs } from "~/domain/engine/index.ts";
import type { Lang } from "~/i18n/index.ts";
import type { loadGround } from "./ground.ts";
import { stepOf } from "./style.js";

type Ground = Awaited<ReturnType<typeof loadGround>>;
type Properties = Record<string, unknown>;

export const collection = (features: Feature[]): FeatureCollection => ({ type: "FeatureCollection", features });
const feature = (geometry: Geometry, properties: Properties): Feature => ({ type: "Feature", properties, geometry });
export const pointAt = ({ lng, lat }: Point, properties: Properties) => feature({ type: "Point", coordinates: [lng, lat] }, properties);

/** The stations that mark the middle of the cities named on the far-out map. */
const CITIES = ["Tokyo", "Yokohama", "Kawasaki", "Omiya", "Chiba", "Hachioji", "Machida", "Kashiwa", "Kawagoe", "Tachikawa", "Funabashi", "Kasukabe"];

/** The overlays that never change. `name` is the name in the data, and `label` is what the map says. */
export function fixedOverlays(ground: Ground, { stations }: Region, options: Options, { words, names }: Lang) {
  const rent = new Map(Object.values(options.regions).flatMap((areas) => areas.map((a) => [a.area, a.median_yen_per_m2] as const)));
  const cities = CITIES.flatMap((name) => {
    const place = stations.find((s) => s.name === name);
    return place ? pointAt(place, { name, label: words.map.city(name), kind: "city" }) : [];
  });
  const inWard = new Map<string, Point[]>();
  for (const s of stations) if (s.ward) inWard.set(s.ward, [...(inWard.get(s.ward) ?? []), s]);
  // A ward's name stands in the middle of its stations.
  const wards = [...inWard].map(([ward, places]) => {
    const middle = (k: "lat" | "lng") => places.reduce((sum, s) => sum + s[k], 0) / places.length;
    return pointAt({ lat: middle("lat"), lng: middle("lng") }, { label: words.map.ward(names.area(ward)), kind: "ward" });
  });
  return {
    rail: collection(ground.rail.map(({ color, lines }) => feature({ type: "MultiLineString", coordinates: lines }, { color }))),
    wards: collection(
      ground.areas.flatMap(({ name, rings }) => {
        const yen = rent.get(name);
        return yen === undefined ? [] : feature({ type: "MultiPolygon", coordinates: rings.map((ring) => [ring]) }, { step: stepOf(yen) });
      }),
    ),
    names: collection(stations.map((s) => pointAt(s, { name: s.name, label: names.station(s.name).replace(/（.*/, ""), n: s.lines.length }))),
    towns: collection([...cities, ...wards]),
  };
}

/** Minutes on foot from a station that still count as reached by train. */
const LONGEST_WALK = 20;
const METRES_A_MINUTE = 63;
/** How far one can still walk from each station in the time left, for each band of minutes. */
export function reachOf(engine: Engine, { stations }: Region, to: string, bands: number[]) {
  const minutes = engine.reach(to);
  return collection(
    bands.flatMap((band, i) =>
      stations.flatMap((s, j) => {
        const left = Math.min(band - (s.name === to ? 0 : minutes[j]), LONGEST_WALK);
        return left < 2 ? [] : pointAt(s, { r: left * METRES_A_MINUTE, i, k: -i });
      }),
    ),
  );
}

const area = (ring: Position[], dash = false) => feature({ type: "Polygon", coordinates: [ring] }, { dash });
const KM_PER_DEGREE = 111.2;
function circle({ lng, lat }: Point, km: number): Position[] {
  const wider = 1 / Math.cos((lat * Math.PI) / 180);
  return Array.from({ length: 73 }, (_, i) => {
    const t = (i / 36) * Math.PI;
    return [lng + (km / KM_PER_DEGREE) * wider * Math.cos(t), lat + (km / KM_PER_DEGREE) * Math.sin(t)];
  });
}
/** The place that was searched in: a drawn area, a part of the map or a circle. `trail` is a loop being drawn now. */
export function placeShapes({ map_shape, map_area, near }: SearchArgs, trail: Position[] | null) {
  const shapes: Feature[] = [];
  if (map_shape) shapes.push(area([...map_shape, map_shape[0]]));
  if (map_area) {
    const [w, s, e, n] = map_area;
    const box = [[w, s], [e, s], [e, n], [w, n], [w, s]]; // biome-ignore format: a box reads best on one line
    shapes.push(area(box, true));
  }
  if (near) shapes.push(area(circle(near, near.km ?? 1)));
  if (trail && trail.length > 1) shapes.push(area([...trail, trail[0]]));
  return collection(shapes);
}
