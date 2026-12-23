// The ground under the pins: land, water, roads and rail. It comes from the packed files in public/map/, turned into
// vector tiles right here in the page, so there is no tile server.
import { asDegrees, clip, polygons, SQUARE, STREET, unpack } from "./geometry.ts";
import { type Layers, vectorTile } from "./vectorTile.ts";

interface Square {
  x: number;
  y: number;
  sea?: string;
  borders?: string;
  rivers?: { m: string; w: number }[];
  /** Main roads, from motorways (m) to larger streets (b). */
  a?: string;
  b?: string;
  m?: string;
}
interface Base {
  /** Which street files there are. */
  streets: string[];
  origin: [number, number];
  rail: { name: string; color: string; m: string }[];
  areas: { name: string; jp: string; m: string }[];
  squares: Square[];
}
type StreetSquare = { x: number; y: number } & Partial<Record<"p" | "d" | "c" | "b" | "a" | "m" | "w", string>>;
const MAIN = ["a", "b", "m"] as const;

async function get<T>(name: string): Promise<T> {
  const response = await fetch(`/map/${name}.json`);
  if (!response.ok) throw new Error(`map/${name}.json: ${response.status}`);
  return response.json();
}

export async function loadGround() {
  const base = await get<Base>("base");
  const squares = new Map(base.squares.map((q) => [`${q.x}/${q.y}`, q]));
  const files = new Set(base.streets);
  const asked = new Map<string, Promise<void>>();
  const streets = new Map<string, StreetSquare>();

  function loadStreets(file: string) {
    let loading = asked.get(file);
    if (!loading) {
      loading = get<StreetSquare[]>(`s-${file}`).then(
        (rows) => {
          for (const row of rows) streets.set(`${row.x}/${row.y}`, row);
        },
        // The main roads stand in for now, and the next tile here tries again.
        () => void asked.delete(file),
      );
      asked.set(file, loading);
    }
    return loading;
  }

  /** The whole region, for zoom 7 to 11. */
  function baseTile(z: number, x: number, y: number) {
    const n = 2 ** (11 - z);
    const layers: Layers = { sea: [], rivers: [], borders: [], a: [], b: [], m: [] };
    for (let i = x * n; i < (x + 1) * n; i++)
      for (let j = y * n; j < (y + 1) * n; j++) {
        const q = squares.get(`${i}/${j}`);
        if (!q) continue;
        const lines = (packed: string) => unpack(packed, i * SQUARE, j * SQUARE);
        if (q.sea) for (const polygon of polygons(lines(q.sea))) layers.sea.push({ lines: polygon, area: true });
        if (q.borders) layers.borders.push({ lines: lines(q.borders) });
        for (const r of q.rivers ?? []) layers.rivers.push({ lines: lines(r.m), w: r.w });
        for (const k of MAIN) if (q[k]) layers[k].push({ lines: lines(q[k]) });
      }
    return vectorTile(layers, x * n * SQUARE, y * n * SQUARE, n * SQUARE);
  }

  /** Every street, for zoom 13 and 14. */
  async function streetTile(z: number, x: number, y: number) {
    const n = 2 ** (14 - z);
    const layers: Layers = { p: [], d: [], c: [], b: [], a: [], m: [], w: [] };
    const wanted: [number, number][] = [];
    for (let i = x * n; i < (x + 1) * n; i++) for (let j = y * n; j < (y + 1) * n; j++) wanted.push([i, j]);
    await Promise.all([...new Set(wanted.map(([i, j]) => `${i >> 2}-${j >> 2}`))].filter((file) => files.has(file)).map(loadStreets));
    for (const [i, j] of wanted) {
      const row = streets.get(`${i}/${j}`);
      if (row) {
        for (const k of Object.keys(layers) as (keyof typeof layers & keyof StreetSquare)[]) {
          const packed = row[k];
          if (typeof packed === "string") layers[k].push({ lines: unpack(packed, i * STREET, j * STREET) });
        }
        continue;
      }
      // Outside the area with homes there are only main roads.
      const q = squares.get(`${i >> 3}/${j >> 3}`);
      if (!q) continue;
      for (const k of MAIN) {
        const packed = q[k];
        if (!packed) continue;
        const lines = unpack(packed, q.x * SQUARE, q.y * SQUARE).flatMap((l) => clip(l, i * STREET - 20, j * STREET - 20, (i + 1) * STREET + 20, (j + 1) * STREET + 20));
        if (lines.length) layers[k].push({ lines });
      }
    }
    return vectorTile(layers, x * n * STREET, y * n * STREET, n * STREET);
  }

  const lines = (packed: string) => unpack(packed, ...base.origin).map(asDegrees);
  return {
    /** The tile for an address such as ground://base/9/454/201. */
    async tile(url: string) {
      const [kind, z, x, y] = url.replace("ground://", "").split("/");
      return kind === "base" ? baseTile(+z, +x, +y) : streetTile(+z, +x, +y);
    },
    rail: base.rail.map(({ color, m }) => ({ color, lines: lines(m) })),
    areas: base.areas.map(({ name, m }) => ({ name, rings: lines(m) })),
  };
}
