// Furniture and fixtures seen from above, as SVG. Units are metres.
import { backOf } from "./geometry.ts";
import type { Piece, PieceKind, Wall } from "./types.ts";

/** Two decimals: one centimetre. */
export const n2 = (v: number) => +v.toFixed(2);

const WATER = "#e3f1f5";
const rect = (x: number, y: number, w: number, h: number, r = 0, fill = "#fff") => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="${r}" fill="${fill}"/>`;
const circle = (x: number, y: number, r: number, fill = "none") => `<circle cx="${n2(x)}" cy="${n2(y)}" r="${r}" fill="${fill}"/>`;
const ellipse = (x: number, y: number, rx: number, ry: number, fill: string) => `<ellipse cx="${n2(x)}" cy="${n2(y)}" rx="${n2(rx)}" ry="${n2(ry)}" fill="${fill}"/>`;

type Draw = (x: number, y: number, w: number, h: number, back?: string) => string;

const DRAW: Record<PieceKind, Draw> = {
  tub(x, y, w, h) {
    const wide = w > h;
    return rect(x, y, w, h, 0.08) + rect(x + 0.09, y + 0.09, w - 0.18, h - 0.18, 0.22, WATER) + circle(wide ? x + 0.28 : x + w / 2, wide ? y + h / 2 : y + 0.28, 0.05);
  },
  basin: (x, y, w, h) => rect(x, y, w, h, 0.04) + ellipse(x + w / 2, y + h / 2, Math.min(w * 0.36, 0.26), Math.min(h * 0.36, 0.26), WATER),
  wm: (x, y, w, h) => rect(x, y, w, h, 0.05) + circle(x + w / 2, y + h / 2, 0.19, "#eef0f1"),
  fridge: (x, y, w, h) => `${rect(x, y, w, h, 0.04)}<path d="M${x} ${y}l${w} ${h}M${n2(x + w)} ${y}l${-w} ${h}" fill="none"/>`,
  wc(x, y, w, h, back) {
    const deep = 0.2;
    if (back === "n" || back === "s") {
      const top = back === "n";
      return rect(x, top ? y : y + h - deep, w, deep, 0.03) + ellipse(x + w / 2, top ? y + deep + (h - deep) / 2 : y + (h - deep) / 2, w * 0.38, (h - deep) / 2, "#fff");
    }
    const left = back === "w";
    return rect(left ? x : x + w - deep, y, deep, h, 0.03) + ellipse(left ? x + deep + (w - deep) / 2 : x + (w - deep) / 2, y + h / 2, (w - deep) / 2, h * 0.38, "#fff");
  },
  kit(x, y, w, h) {
    const wide = w > h;
    const long = wide ? w : h;
    const deep = wide ? h : w;
    const at = (along: number, across: number): [number, number] => (wide ? [x + along, y + across] : [x + across, y + along]);
    const small = long < 1.25;
    const large = long > 1.7;
    const hob = small ? [[0.12, 0.5]] : [[0.2, 0.32], [0.46, 0.32], ...(large ? [[0.33, 0.7]] : [])];
    const burners = hob.map(([a, b]) => circle(...at(a + 0.08, deep * b), 0.1, "#dcdcd8")).join("");
    const [sx, sy] = at(long - (large ? 0.95 : 0.5), deep * 0.2);
    const sink = large ? 0.65 : 0.4;
    const [lx, ly] = at(small ? 0.36 : 0.68, 0);
    return `${rect(x, y, w, h, 0.03, "#fbfaf7")}${burners}${wide ? rect(sx, sy, sink, deep * 0.6, 0.06, WATER) : rect(sx, sy, deep * 0.6, sink, 0.06, WATER)}<path d="M${n2(lx)} ${n2(ly)}${wide ? "v" : "h"}${n2(deep)}" fill="none"/>`;
  },
  bed(x, y, w, h) {
    const wide = w > h;
    const sleepers = w > 1.2 && h > 1.2 ? 2 : 1;
    const across = wide ? h : w;
    let pillows = "";
    for (let i = 0; i < sleepers; i++) {
      const along = (i * across) / sleepers;
      const width = across / sleepers - 0.2;
      pillows += wide ? rect(x + 0.08, y + 0.1 + along, 0.36, width, 0.08) : rect(x + 0.1 + along, y + 0.08, width, 0.36, 0.08);
    }
    const fold = wide ? `M${n2(x + 0.62)} ${y}v${h}` : `M${x} ${n2(y + 0.62)}h${w}`;
    return `${rect(x, y, w, h, 0.07, "#fdfcfa")}${pillows}<path d="${fold}" fill="none"/>`;
  },
  sofa(x, y, w, h) {
    const b = 0.2;
    const frame = rect(x, y, w, h, 0.12, "#e9edf0");
    if (w > h) return `${frame}${rect(x + b, y + b, w - 2 * b, h - b, 0.06, "#f7f9fa")}<path d="M${n2(x + w / 2)} ${n2(y + b)}v${n2(h - b)}" fill="none"/>`;
    return `${frame}${rect(x + b, y + b, w - b, h - 2 * b, 0.06, "#f7f9fa")}<path d="M${n2(x + b)} ${n2(y + h / 2)}h${n2(w - b)}" fill="none"/>`;
  },
  dining(x, y, w, h) {
    const wide = w > h;
    const seats = [-0.1, (wide ? h : w) + 0.1].flatMap((across) => [0.27, 0.73].map((part) => (wide ? [x + w * part, y + across] : [x + across, y + h * part])));
    return seats.map(([a, b]) => rect(a - 0.19, b - 0.19, 0.38, 0.38, 0.08, "#f4efe6")).join("") + rect(x, y, w, h, 0.06, "#fffdf9");
  },
  car(x, y, w, h) {
    const upright = h > w;
    const L = upright ? h : w;
    const D = upright ? w : h;
    const place = upright ? `translate(${n2(x)} ${n2(y)})` : `translate(${n2(x)} ${n2(y + h)}) rotate(-90)`;
    const windscreen = `M${n2(D * 0.14)} ${n2(L * 0.3)}Q${n2(D / 2)} ${n2(L * 0.23)} ${n2(D * 0.86)} ${n2(L * 0.3)}L${n2(D * 0.78)} ${n2(L * 0.4)}H${n2(D * 0.22)}z`;
    const rear = `M${n2(D * 0.2)} ${n2(L * 0.66)}H${n2(D * 0.8)}L${n2(D * 0.86)} ${n2(L * 0.73)}H${n2(D * 0.14)}z`;
    return `<g transform="${place}"><rect width="${n2(D)}" height="${n2(L)}" rx=".42" fill="#fff"/><rect x="${n2(D * 0.1)}" y="${n2(L * 0.24)}" width="${n2(D * 0.8)}" height="${n2(L * 0.52)}" rx=".24" fill="#eef1f3"/><path d="${windscreen}${rear}" fill="#cfd8de"/></g>`;
  },
  table: (x, y, w, h) => rect(x, y, w, h, 0.1, "#fffdf9"),
  desk(x, y, w, h) {
    const top = rect(x, y, w, h, 0.03, "#fffdf9");
    if (w > h) return circle(x + w / 2, y + h + 0.12, 0.2, "#f4efe6") + top + rect(x + w / 2 - 0.22, y + 0.1, 0.44, 0.26, 0.03, "#d9dee2");
    return circle(x + w + 0.12, y + h / 2, 0.2, "#f4efe6") + top + rect(x + 0.1, y + h / 2 - 0.22, 0.26, 0.44, 0.03, "#d9dee2");
  },
};

export const drawPiece = ([kind, x, y, w, h, back]: Piece) => DRAW[kind](x, y, w, h, back);

/** Beds, sofas and desks are drawn with their back to the top or left, so the others are mirrored. */
export function drawFacing(piece: Piece, walls: Wall[]): string {
  const [kind, x, y, w, h] = piece;
  const back = backOf(piece, walls);
  if (!["bed", "sofa", "desk"].includes(kind) || back === "n" || back === "w") return drawPiece(piece);
  const mirror = back === "s" ? `matrix(1 0 0 -1 0 ${n2(2 * y + h)})` : `matrix(-1 0 0 1 ${n2(2 * x + w)} 0)`;
  return `<g transform="${mirror}">${drawPiece(piece)}</g>`;
}
