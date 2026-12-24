// Draws a plan as an SVG picture, sized to fit a card.
import { drawFacing, drawPiece, n2 } from "./fixtures.ts";
import { DIRECTION, has, lengthOf } from "./geometry.ts";
import type { Opening, Plan, Rect, RoomKind, Wall } from "./types.ts";

/** What a plan says. LDK, DK, WIC and P are the same in either language. `room` is the only room of a studio. */
export interface PlanWords {
  garage: string;
  bedroom: string;
  room: string;
  tatami: string;
  size(m2: string): string;
  label(layout: string, m2: number): string;
}
const ENGLISH: PlanWords = {
  garage: "Garage",
  bedroom: "Bed",
  room: "Room",
  tatami: "Tatami",
  size: (m2) => `${m2} m²`,
  label: (layout, m2) => `Sketch floor plan of a ${layout}, ${m2} square metres`,
};
const FLOOR: Record<RoomKind, string> = {
  r: "url(#p-wood)",
  l: "url(#p-oak)",
  k: "url(#p-oak)",
  h: "url(#p-oak)",
  t: "url(#p-mat)",
  w: "url(#p-tile)",
  b: "url(#p-tile)",
  o: "url(#p-tile)",
  u: "url(#p-tile)",
  e: "url(#p-stone)",
  c: "#ece5da",
  s: "#ece5da",
  z: "#f4ead9",
  g: "url(#p-stone)",
};
const INK = "#2b2f34";
const THIN = "#6b6860";
const GLASS = "#5b9db8";
const WIDTH = 320;
const HEIGHT = 236;

interface Label {
  name: string;
  area?: number;
  x: number;
  y: number;
  small: boolean;
}

function closetRail([x, y, w, h]: Rect) {
  const d = w > h ? `M${n2(x + 0.1)} ${n2(y + h / 2)}h${n2(w - 0.2)}` : `M${n2(x + w / 2)} ${n2(y + 0.1)}v${n2(h - 0.2)}`;
  return `<path d="${d}" stroke="${THIN}" stroke-width=".03" stroke-dasharray=".12 .07" fill="none"/>`;
}

function stairs([x, y, w, h]: Rect) {
  const steps = Math.round(Math.max(w, h) / 0.25);
  let d = "";
  for (let i = 1; i < steps; i++) d += w > h ? `M${n2(x + (w * i) / steps)} ${n2(y)}v${n2(h)}` : `M${n2(x)} ${n2(y + (h * i) / steps)}h${n2(w)}`;
  const middle = w > h ? `M${n2(x + 0.25)} ${n2(y + h / 2)}h${n2(w - 0.5)}` : `M${n2(x + w / 2)} ${n2(y + 0.25)}v${n2(h - 0.5)}`;
  return `<path d="${d}" stroke="#a99f8c" stroke-width=".03"/><path d="${middle}" stroke="${THIN}" stroke-width=".04"/>`;
}

function drawRooms({ home, rooms }: Plan, words: PlanWords) {
  const names: Partial<Record<RoomKind, string>> = { g: words.garage, r: words.bedroom, t: words.tatami, l: "LDK" };
  const labels: Label[] = [];
  let svg = "";
  for (const [kind, ...rects] of rooms) {
    // Each floor runs a centimetre under its walls, so that no gap shows between two rooms.
    svg += `<path d="${rects.map(([x, y, w, h]) => `M${n2(x - 0.01)} ${n2(y - 0.01)}h${n2(w + 0.02)}v${n2(h + 0.02)}h${n2(-w - 0.02)}z`).join("")}" fill="${FLOOR[kind]}"/>`;
    const area = rects.reduce((a, [, , w, h]) => a + w * h, 0);
    const biggest = rects.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a));
    let name = names[kind];
    if (kind === "r" && home.bedrooms === 0) name = words.room;
    if (kind === "l" && home.layout === "1DK") name = "DK";
    if (kind === "c") {
      svg += closetRail(biggest);
      if (has(home, "walk-in closet") && area > 2 && !labels.some((q) => q.name === "WIC")) name = "WIC";
    }
    if (kind === "z") svg += stairs(biggest);
    if (name) labels.push({ name, area, x: biggest[0] + biggest[2] / 2, y: biggest[1] + biggest[3] / 2, small: name === "WIC" || kind === "g" });
  }
  return { svg, labels };
}

const drawBalcony = ([x, y, w, h]: Rect) => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" fill="url(#p-deck)" stroke="${INK}" stroke-width=".05"/>`;

function drawParking([x, y, w, h]: Rect, carport: boolean) {
  const roof = carport
    ? `<rect x="${n2(x + 0.1)}" y="${n2(y + 0.1)}" width="${n2(w - 0.2)}" height="${n2(h - 0.2)}" fill="${GLASS}" fill-opacity=".12" stroke="${INK}" stroke-width=".06" stroke-dasharray=".3 .15"/>`
    : "";
  return `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" fill="url(#p-stone)" stroke="${THIN}" stroke-width=".04"/><g stroke="${THIN}" stroke-width=".03">${drawPiece(["car", x + w / 2 - 0.87, y + 0.35, 1.74, 4])}</g>${roof}`;
}

function drawWalls(walls: Wall[]) {
  const line = (w: Wall) => (w.vertical ? `M${n2(w.pos)} ${n2(w.from)}V${n2(w.to)}` : `M${n2(w.from)} ${n2(w.pos)}H${n2(w.to)}`);
  const path = (kind: Wall["kind"], width: string) =>
    `<path d="${walls
      .filter((w) => w.kind === kind)
      .map(line)
      .join("")}" stroke="${INK}" stroke-width="${width}" stroke-linecap="square" fill="none"/>`;
  return path(1, ".11") + path(2, ".2");
}

function drawOpening(opening: Opening, scale: Plan["scale"]) {
  const x = opening[1] * scale[0];
  const y = opening[2] * scale[1];
  const [dx, dy] = DIRECTION[opening[3]];
  const length = lengthOf(opening, scale);

  if (opening[0] === "d" || opening[0] === "m") {
    const front = opening[0] === "m";
    const [sx, sy] = DIRECTION[opening[4]];
    const start = `M${n2(x)} ${n2(y)}`;
    const end = `${n2(x + dx * length)} ${n2(y + dy * length)}`;
    const leaf = `${n2(x + sx * length)} ${n2(y + sy * length)}`;
    const sweep = dx * sy - dy * sx > 0 ? 0 : 1;
    return `<path d="${start}L${end}" stroke="#f3ede2" stroke-width="${front ? 0.24 : 0.15}"/><path d="${start}L${leaf}A${length} ${length} 0 0 ${sweep} ${end}" fill="none" stroke="${THIN}" stroke-width=".03"/><path d="${start}L${leaf}" stroke="${INK}" stroke-width="${front ? 0.08 : 0.055}"/>`;
  }

  /** A point along the opening, and off to its side. */
  const at = (along: number, off: number) => `${n2(x + dx * along + dy * off)} ${n2(y + dy * along + dx * off)}`;
  const line = (from: number, to: number, off: number, width: number, color = INK) => `<path d="M${at(from, off)}L${at(to, off)}" stroke="${color}" stroke-width="${width}"/>`;
  switch (opening[0]) {
    case "o":
      return line(0.08, length - 0.08, 0, 0.16, "#efe6d6") + line(0.08, length - 0.08, 0, 0.025, THIN);
    case "s":
      return line(0, length, 0, 0.15, "#f3ede2") + line(0, length * 0.54, -0.035, 0.045) + line(length * 0.46, length, 0.035, 0.045);
    case "G":
      return `${line(0, length, 0, 0.24, "#f3efe8")}${line(0, length, -0.05, 0.05)}<path d="M${at(0, 0.06)}L${at(length, 0.06)}" stroke="${INK}" stroke-width=".04" stroke-dasharray=".16 .1"/>`;
    case "f": {
      const folds = Math.max(2, Math.round(length / 0.45));
      let d = "";
      for (let i = 0; i <= folds; i++) d += (i ? "L" : "M") + at((length * i) / folds, i % 2 ? 0.11 : 0);
      return `${line(0, length, 0, 0.15, "#f3ede2")}<path d="${d}" fill="none" stroke="${INK}" stroke-width=".04"/>`;
    }
    default:
      return line(0, length, 0, 0.24, INK) + line(0.05, length - 0.05, 0, 0.15, "#fff") + line(0.05, length - 0.05, 0, 0.04, GLASS);
  }
}

/** Paints over a corner that is cut off, then draws the slanted wall with a window in it. */
function drawCut({ template, scale: [kx, ky] }: Plan) {
  if (!template.cut) return "";
  const [cx, cy, a, b] = [template.cut[0] * kx, template.cut[1] * ky, template.cut[2] * kx, template.cut[3] * ky];
  if (Math.abs(a) <= 0.3) return "";
  const ux = Math.sign(a) * 0.2;
  const uy = Math.sign(b) * 0.2;
  const p = (s: number) => `${n2(cx + a * (1 - s))} ${n2(cy + b * s)}`;
  return `<path d="M${n2(cx - ux)} ${n2(cy - uy)}L${n2(cx + a)} ${n2(cy - uy)}V${n2(cy)}L${n2(cx)} ${n2(cy + b)}H${n2(cx - ux)}z" fill="#f3efe8"/><path d="M${p(0)}L${p(1)}" stroke="${INK}" stroke-width=".2" stroke-linecap="round"/><path d="M${p(0.2)}L${p(0.8)}" stroke="#fff" stroke-width=".12"/><path d="M${p(0.2)}L${p(0.8)}" stroke="${GLASS}" stroke-width=".04"/>`;
}

/** The plan as an SVG string. It needs PLAN_DEFS once in the page for the floor textures. */
export function drawPlan(plan: Plan, words = ENGLISH): string {
  const { home, template, scale, balcony, parking, turn, tall, extent, north } = plan;
  const { svg: rooms, labels } = drawRooms(plan, words);
  let floor = (balcony ? drawBalcony(balcony) : "") + rooms;
  if (parking) {
    const [x, y, w, h] = parking;
    labels.push({ name: "P", x: x + w / 2, y: y + h - 0.3, small: true });
    floor = drawParking(parking, home.parking.startsWith("carport")) + floor;
  }
  const furniture = plan.pieces.map((p) => drawFacing(p, plan.walls)).join("");
  const openings = plan.openings.map((o) => drawOpening(o, scale)).join("");

  // Fit the card.
  const [x0, y0, x1, y1] = extent;
  const [w, h] = tall ? [y1 - y0, x1 - x0] : [x1 - x0, y1 - y0];
  const zoom = Math.min((WIDTH - 26) / w, (HEIGHT - 52) / h, 34);
  const onCard = (x: number, y: number) => {
    const a = x - (x0 + x1) / 2;
    const b = y - (y0 + y1) / 2;
    return [WIDTH / 2 + zoom * (turn[0] * a + turn[2] * b), HEIGHT / 2 - 9 + zoom * (turn[1] * a + turn[3] * b)];
  };
  const matrix = [...turn.map((v) => v * zoom), ...onCard(0, 0)].map((v) => +v.toFixed(3)).join(" ");

  const far = zoom < 18;
  const names = labels.map((label) => {
    const [x, y] = onCard(label.x, label.y);
    if (label.small) return `<text x="${n2(x)}" y="${n2(y + 3)}" font-size="8">${label.name}</text>`;
    return `<text x="${n2(x)}" y="${n2(y)}" font-size="${far ? 9.5 : 11}">${label.name}</text><text x="${n2(x)}" y="${n2(y + (far ? 8.5 : 10))}" font-size="${far ? 7.5 : 8.5}" font-weight="500">${words.size(label.area?.toFixed(1) ?? "")}</text>`;
  });
  const storeys = (template.tags ?? []).map(([name, a, b]) => {
    const [x, y] = onCard(a * scale[0], b * scale[1]);
    return `<text x="${n2(x)}" y="${n2(y)}" font-size="9">${name}</text>`;
  });
  const text = [...names, ...storeys].join("");
  // Where the N of the compass stands. When it is at the bottom, the compass moves up, so that it isn't squeezed against the edge.
  const letter = -Math.cos((north * Math.PI) / 180) * 15 + 3;

  return `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${words.label(home.layout, home.size_m2)}"><g transform="matrix(${matrix})">${floor}<g stroke="${THIN}" stroke-width=".03">${furniture}</g>${drawWalls(plan.walls)}${openings}${drawCut(plan)}</g><g text-anchor="middle" font-weight="700" fill="${INK}" stroke="#fff" stroke-opacity=".85" stroke-width="3" paint-order="stroke" stroke-linejoin="round">${text}</g>
<g transform="translate(300 ${n2(Math.min(HEIGHT - 19, HEIGHT - 5 - letter))})" fill="${INK}"><g transform="rotate(${n2(north)})"><path d="M0-10L4 6 0 3-4 6z"/></g><text x="${n2(-Math.sin((-north * Math.PI) / 180) * 15)}" y="${n2(letter)}" font-size="8" font-weight="700" text-anchor="middle">N</text></g>
<g transform="translate(12 ${HEIGHT - 8})"><path d="M0-3v3h${n2(2 * zoom)}v-3" fill="none" stroke="${INK}"/><text x="${n2(2 * zoom + 4)}" y="1" font-size="8" fill="${INK}">2 m</text></g></svg>`;
}

/** Shared floor textures: put this once in the page. */
export const PLAN_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<pattern id="p-wood" width="1.8" height=".36" patternUnits="userSpaceOnUse"><path fill="#efd9b6" d="M0 0h1.8v.36H0z"/><path d="M0 0h1.8M0 .18h1.8M.5 0v.18M1.3 .18v.18" stroke="#ddc094" stroke-width=".02"/></pattern>
<pattern id="p-oak" width="2" height=".4" patternUnits="userSpaceOnUse"><path fill="#f7ebd6" d="M0 0h2v.4H0z"/><path d="M0 0h2M0 .2h2M.6 0v.2M1.5 .2v.2" stroke="#e8d5b4" stroke-width=".02"/></pattern>
<pattern id="p-mat" width="1.8" height="1.8" patternUnits="userSpaceOnUse"><path fill="#cfd9a8" d="M0 0h1.8v1.8H0z"/><path d="M0 .9h1.8M.9 .9v.9M0 0h1.8M0 0v1.8" stroke="#7d8a4e" stroke-width=".04"/></pattern>
<pattern id="p-tile" width=".3" height=".3" patternUnits="userSpaceOnUse"><path fill="#d5e8ee" d="M0 0h.3v.3H0z"/><path d="M0 0h.3M0 0v.3" stroke="#bcd7e0" stroke-width=".02"/></pattern>
<pattern id="p-stone" width=".5" height=".5" patternUnits="userSpaceOnUse"><path fill="#c9c5bd" d="M0 0h.5v.5H0z"/><path d="M0 0h.5M0 0v.5" stroke="#b3aea4" stroke-width=".03"/></pattern>
<pattern id="p-deck" width=".24" height=".24" patternUnits="userSpaceOnUse"><path fill="#e4e7e3" d="M0 0h.24v.24H0z"/><path d="M0 0h.24" stroke="#c8cdc6" stroke-width=".03"/></pattern></defs></svg>`;
