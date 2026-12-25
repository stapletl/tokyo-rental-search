// What the map looks like: every layer of the ground, the shading and the names, in the style language of MapLibre.
import { blend } from "./look.ts";

export const FONT = "DM Sans Variable";
/** For Japanese names, which DM Sans does not have. The same as in base.css. */
export const IDEOGRAPHS = '"Hiragino Sans", "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif';
// Line widths in pixels at zoom 8 to 16 (screen zoom, where one tile is 512 pixels).
const WIDE = {
  p: [0, 0, 0, 0, 0, 0, 0.6, 1.2, 2.4],
  d: [0, 0, 0, 0, 0, 0.7, 1.6, 3.4, 7],
  c: [0, 0, 0, 0, 0, 1.3, 2.8, 5.2, 10],
  b: [0.2, 0.4, 0.6, 0.9, 1.4, 2.4, 4.4, 7.6, 14],
  a: [0.6, 0.8, 1.1, 1.6, 2.2, 3.4, 5.6, 9.6, 17],
  m: [0.9, 1.1, 1.5, 2, 2.8, 4, 6.4, 10, 17],
  rail: [1, 1.2, 1.5, 1.9, 2.2, 2.5, 2.9, 3.4, 4],
};
const byZoom = (v, add = 0) => ["interpolate", ["linear"], ["zoom"], ...v.flatMap((w, i) => [i + 8, w ? w + add : 0])];
const MPP = 78271.517 * Math.cos((35.68 * Math.PI) / 180); // metres per pixel at zoom 0
const metres = (m, least = 0) => {
  const at = (z) => {
    const v = ["/", m, MPP / 2 ** z];
    return least ? ["max", least, v] : v;
  };
  return ["interpolate", ["exponential", 2], ["zoom"], ...[8, 10, 12, 14, 16, 18].flatMap((z) => [z, at(z)])];
};
export const FEATURES = (features) => ({ type: "FeatureCollection", features });

/** Rent per m² is shaded in six steps, from under the first of these to over the last. */
const STEPS = [2000, 2500, 3000, 3500, 4000];
const SHADES = [0.08, 0.2, 0.34, 0.48, 0.62, 0.78];
export const stepOf = (yenPerM2) => STEPS.filter((s) => yenPerM2 >= s).length;
export const priceTints = (look) => SHADES.map((s) => blend(look.price, look.land, s));
/** Travel times are shaded in two or three bands, the shortest darkest. */
const BANDS = [0.5, 0.29, 0.13];
export const travelTint = (look, band, bands) => blend(look.travel, look.land, BANDS[band + (bands === 2 ? 1 : 0)]);

/** Smaller stations get their names further in. The one people travel to has a mark of its own instead. */
export const namedStations = (dest) => ["all", [">=", ["get", "n"], ["step", ["zoom"], 4, 12, 2, 13, 1]], ["!=", ["get", "name"], dest ?? ""]];

/** `data` holds the GeoJSON of every source that isn't a tile. */
export function mapStyle({ look, shade, bands, dest, data }) {
  const prices = priceTints(look);
  const line = (id, source, layer, color, width, more = {}) => ({
    id,
    source,
    "source-layer": layer,
    type: "line",
    layout: { "line-cap": "round", "line-join": "round" },
    ...more,
    paint: { "line-color": color, "line-width": width, ...more.paint },
  });
  const words = (id, source, more) => ({
    id,
    source,
    type: "symbol",
    ...more,
    layout: { "text-font": ["semibold", FONT], "text-size": 13, "text-padding": 3, "text-max-width": 30, ...more.layout },
    paint: { "text-color": look.ink, "text-halo-color": look.halo, "text-halo-width": 1.7, ...more.paint },
  });
  return {
    version: 8,
    transition: { duration: 0, delay: 0 },
    sources: {
      base: { type: "vector", tiles: ["ground://base/{z}/{x}/{y}"], minzoom: 7, maxzoom: 11 },
      streets: { type: "vector", tiles: ["ground://streets/{z}/{x}/{y}"], minzoom: 13, maxzoom: 14 },
      wards: { type: "geojson", data: data.wards, tolerance: 0.2 },
      rail: { type: "geojson", data: data.rail, tolerance: 0.2 },
      names: { type: "geojson", data: data.names },
      towns: { type: "geojson", data: data.towns },
      reach: { type: "geojson", data: data.reach, maxzoom: 10, buffer: 512 },
      shapes: { type: "geojson", data: data.shapes },
      guard: { type: "geojson", data: data.guard, maxzoom: 14 },
    },
    layers: [
      { id: "land", type: "background", paint: { "background-color": look.land } },
      {
        id: "price",
        type: "fill",
        source: "wards",
        layout: { visibility: shade === "price" ? "visible" : "none" },
        paint: { "fill-color": ["match", ["get", "step"], ...prices.slice(0, -1).flatMap((tint, i) => [i, tint]), prices.at(-1)] },
      },
      {
        id: "travel",
        type: "circle",
        source: "reach",
        layout: { "circle-sort-key": ["get", "k"] },
        paint: {
          "circle-radius": metres(["get", "r"]),
          "circle-color": ["match", ["get", "i"], 0, travelTint(look, 0, bands), 1, travelTint(look, 1, bands), travelTint(look, 2, 3)],
        },
      },
      { id: "sea", type: "fill", source: "base", "source-layer": "sea", paint: { "fill-color": look.water } },
      line("borders", "base", "borders", look.border, 1, { maxzoom: 14, paint: { "line-opacity": ["interpolate", ["linear"], ["zoom"], 7.5, 0.15, 9.6, 1] } }),
      line("rivers", "base", "rivers", look.water, metres(["get", "w"], 0.9), { filter: ["any", [">", ["get", "w"], 20], [">=", ["zoom"], 10]] }),
      line("streams", "streets", "w", look.water, byZoom([0, 0, 0, 0, 0, 0.8, 1.2, 2.5, 3])),
      ...[..."bam"].map((k) =>
        line("main-" + k, "base", k, k === "b" ? look.far : look[k], byZoom(WIDE[k]), {
          maxzoom: 13,
          paint: { "line-opacity": ["interpolate", ["linear"], ["zoom"], 7.5, k === "b" ? 0 : 0.35, 9.6, 1] },
        }),
      ),
      ...[..."dcbam"].map((k) => line("edge-" + k, "streets", k, look.casing, byZoom(WIDE[k], 1.6), { minzoom: 13 })),
      ...[..."pdcbam"].map((k) =>
        line("road-" + k, "streets", k, "dcb".includes(k) ? ["interpolate", ["linear"], ["zoom"], 13, look.casing, 13.8, look[k]] : look[k], byZoom(WIDE[k]), { minzoom: 13 }),
      ),
      {
        id: "rail-edge",
        type: "line",
        source: "rail",
        minzoom: 11,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": look.land, "line-width": byZoom(WIDE.rail, 1.8), "line-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0, 12, 1] },
      },
      {
        id: "rail",
        type: "line",
        source: "rail",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["get", "color"], "line-width": byZoom(WIDE.rail), "line-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.42, 11, 0.55, 13, 0.74] },
      },
      { id: "shape-fill", type: "fill", source: "shapes", filter: ["!", ["get", "dash"]], paint: { "fill-color": "#ff5c0a", "fill-opacity": 0.08 } },
      {
        id: "shape-line",
        type: "line",
        source: "shapes",
        filter: ["!", ["get", "dash"]],
        layout: { "line-join": "round" },
        paint: { "line-color": "#ff5c0a", "line-width": 2.5 },
      },
      { id: "shape-dash", type: "line", source: "shapes", filter: ["get", "dash"], paint: { "line-color": "#ff5c0a", "line-width": 2.5, "line-dasharray": [2.5, 2] } },
      {
        id: "dots",
        type: "circle",
        source: "names",
        minzoom: 10.6,
        filter: [">=", ["get", "n"], ["step", ["zoom"], 2, 12, 1]],
        paint: {
          "circle-color": look.dot,
          "circle-stroke-color": look.ink,
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, ["+", 1.4, ["*", 0.35, ["min", 5, ["get", "n"]]]], 14, ["+", 3, ["*", 0.7, ["min", 5, ["get", "n"]]]]],
          "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 11, 1.1, 14, 1.9],
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 10.6, 0, 11, 1],
          "circle-stroke-opacity": ["interpolate", ["linear"], ["zoom"], 10.6, 0, 11, 1],
        },
      },
      words("wards", "towns", {
        minzoom: 9.7,
        maxzoom: 13,
        filter: ["==", ["get", "kind"], "ward"],
        layout: {
          "text-field": ["get", "label"],
          "text-font": ["medium", FONT],
          "text-variable-anchor": ["center", "top", "bottom"],
          "text-radial-offset": 1.3,
          "text-justify": "auto",
        },
        paint: { "text-color": look.soft },
      }),
      words("stations", "names", {
        minzoom: 11,
        filter: namedStations(dest),
        layout: {
          "text-field": ["get", "label"],
          "text-variable-anchor": ["left", "right", "top", "bottom"],
          "text-radial-offset": 0.75,
          "text-justify": "auto",
          "symbol-sort-key": ["-", 0, ["get", "n"]],
        },
      }),
      words("cities", "towns", {
        maxzoom: 11,
        filter: ["==", ["get", "kind"], "city"],
        layout: {
          "text-field": ["get", "label"],
          "text-font": ["bold", FONT],
          "text-size": ["match", ["get", "name"], "Tokyo", 17, 14],
          // On its place, or else below, above or beside it: the first of these with no pin in the way
          "text-variable-anchor-offset": ["center", [0, 0], "top", [0, 1.5], "bottom", [0, -1.5], "left", [0.9, 0], "top-left", [0.6, 0.4], "right", [-0.9, 0]],
          "text-justify": "auto",
          "symbol-sort-key": ["match", ["get", "name"], "Tokyo", 0, 1],
        },
      }),
      // Unseen words about the size of each pin, so that names keep clear of the pins. The largest once covered half of "Tokyo".
      words("guard", "guard", {
        layout: { "text-field": ["get", "t"], "text-size": ["get", "size"], "text-allow-overlap": true, "text-padding": 4 },
        paint: { "text-opacity": 0 },
      }),
    ],
  };
}
