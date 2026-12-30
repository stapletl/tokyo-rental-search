// Furniture for the doll-house models. Every piece stands with its back at z = 0, facing +z, centred on x = 0, and fills the width
// and depth it is given, so that it lands exactly where the floor plan shows it.
import { curve, mix, oval, rr, S, sides } from "./mesh.js";

const base = { trim: "#f5f2ec", wall: "#f4f0e8", white: "#f7f5f1", steel: "#c3c7c9", chrome: "#dfe3e5", black: "#26282b", ceramic: "#fbfbf9", water: "#a9d3dc" };
export const STYLES = [
  {
    ...base,
    name: "Oak and linen",
    plank: "#d9c3a3",
    bedroom: "#d2b998",
    wood: "#c89f6e",
    dark: "#80593a",
    door: "#e6d6bd",
    accent: "#cdbfa6",
    sofa: "#d5ccbc",
    cushA: "#7e9180",
    cushB: "#c5875a",
    bed: "#f4f0e9",
    throw: "#8a9c89",
    rug: "#e9e1d3",
    rug2: "#c2b399",
    curtain: "#eee8dc",
    kit: "#f3efe7",
    counter: "#e3ded5",
    tile: "#dfe5e4",
    bath: "#e8ebe9",
    frame: "#57514a",
    ext: "#ded8cc",
    front: "#6a5139",
    chair: "#c89f6e",
    seat: "#e8dfcf",
  },
  {
    ...base,
    name: "Nordic blue",
    plank: "#e0d0b8",
    bedroom: "#d9c7ab",
    wood: "#d6b384",
    dark: "#6d5640",
    door: "#f3f1ec",
    accent: "#a9bac4",
    sofa: "#8fa3b0",
    cushA: "#e9c46a",
    cushB: "#e8e4dc",
    bed: "#f2f3f3",
    throw: "#5f7d92",
    rug: "#e8ebec",
    rug2: "#9fb2bd",
    curtain: "#e9edef",
    kit: "#e9eef0",
    counter: "#f1efea",
    tile: "#d9e4ea",
    bath: "#e3ebef",
    frame: "#e8eaea",
    ext: "#d9dde0",
    front: "#35536a",
    chair: "#e3c79c",
    seat: "#8fa3b0",
  },
  {
    ...base,
    name: "Walnut and rust",
    plank: "#b08e6b",
    bedroom: "#a88664",
    wood: "#8f6141",
    dark: "#5b3b28",
    door: "#a87a52",
    accent: "#b9a48e",
    sofa: "#a7563a",
    cushA: "#e4cfa8",
    cushB: "#3f5a57",
    bed: "#f3ece1",
    throw: "#b7603f",
    rug: "#e6d5bd",
    rug2: "#9c5a3f",
    curtain: "#eadfce",
    kit: "#8f6141",
    counter: "#ebe6dd",
    tile: "#e4dccf",
    bath: "#e9e3d9",
    frame: "#3e3933",
    ext: "#cfc4b4",
    front: "#4b2f20",
    chair: "#7e5437",
    seat: "#d9b48a",
  },
  {
    ...base,
    name: "Sage and ash",
    plank: "#dccbb0",
    bedroom: "#d5c2a4",
    wood: "#cdb08a",
    dark: "#6b6250",
    door: "#ede8dd",
    accent: "#a5b39b",
    sofa: "#93a488",
    cushA: "#f0e8d8",
    cushB: "#c99a62",
    bed: "#f3f2ea",
    throw: "#a8b89c",
    rug: "#eae6d8",
    rug2: "#94a386",
    curtain: "#ebebdf",
    kit: "#a9b79f",
    counter: "#efebe2",
    tile: "#dde5dc",
    bath: "#e6ebe4",
    frame: "#4d534a",
    ext: "#dcdccf",
    front: "#4d5f4c",
    chair: "#cdb08a",
    seat: "#a8b59c",
  },
  {
    ...base,
    name: "Graphite",
    plank: "#c6b7a2",
    bedroom: "#bdac95",
    wood: "#a88d6d",
    dark: "#3d3a37",
    door: "#dcd9d3",
    accent: "#8d9296",
    sofa: "#5d6469",
    cushA: "#d9d5cc",
    cushB: "#c9a24f",
    bed: "#eeeeec",
    throw: "#54595e",
    rug: "#dcdbd7",
    rug2: "#7c8287",
    curtain: "#dedddb",
    kit: "#4b5054",
    counter: "#e6e4e0",
    tile: "#d6dadc",
    bath: "#e0e3e4",
    frame: "#2f3235",
    ext: "#c5c7c7",
    front: "#2d3033",
    chair: "#3d3a37",
    seat: "#8d9296",
  },
  {
    ...base,
    name: "Blush and birch",
    plank: "#e1cfb3",
    bedroom: "#dbc8aa",
    wood: "#dcbd92",
    dark: "#8a6248",
    door: "#f4efe6",
    accent: "#dcb8a6",
    sofa: "#d8a792",
    cushA: "#f5ede2",
    cushB: "#8a9a86",
    bed: "#f8f3ed",
    throw: "#d7a08a",
    rug: "#f0e6da",
    rug2: "#d3a994",
    curtain: "#f3e9df",
    kit: "#f2ebe1",
    counter: "#ece4da",
    tile: "#ebe2dc",
    bath: "#efe9e4",
    frame: "#6b5a4d",
    ext: "#e3d8cb",
    front: "#9b5e4a",
    chair: "#dcbd92",
    seat: "#e4c2b2",
  },
];

const wood = (B, c, k = 1) => B.paint(c, S.wood, 0.52, 0, k),
  cloth = (B, c, k = 0) => B.paint(c, S.fabric, 0.92, 0, k),
  metal = (B, c = "#c3c7c9", r = 0.3) => B.paint(c, 0, r, 0.85),
  plain = (B, c, r = 0.5) => B.paint(c, 0, r);
const ceramic = (B) => B.paint("#fbfbf9", 0, 0.12);
// Hang the next pieces on the wall behind, so that they go when the wall is lowered.
const onWall = (B, c, f) => {
  const was = B.wall;
  B.wall = c.wall || 0;
  if (c.wall) f();
  B.wall = was;
};

// A throw over the arm of a sofa: out of the seat, over the top and down the outside, where it hangs in soft folds.
// The arm starts at x, is "a" wide and "top" high with edges rounded by r, and the throw covers it from z on, "wide" along it.
function overArm(B, x, a, top, r, z, wide) {
  const line = [0.4, 0.45].map((y) => [0, y, -1, 0, 0]);
  for (const [cx, from] of [
    [r, Math.PI],
    [a - r, Math.PI / 2],
  ])
    for (let i = 0; i < 6; i++) {
      const t = from - (i * Math.PI) / 10;
      line.push([cx + Math.cos(t) * r, top - r + Math.sin(t) * r, Math.cos(t), Math.sin(t), 0]);
    }
  for (let i = 1; i < 8; i++) line.push([a, top - r - i * 0.038, 1, 0, i / 7]);
  B.grid(
    (u, v) => {
      const [px, py, nx, ny, down] = line[Math.round(v * (line.length - 1))],
        q = u * wide,
        fold = Math.sin(q * 74 + Math.sin(q * 17) * 1.5),
        out = 0.002 + 0.008 * Math.min(1, down * 1.6) * (1 + fold);
      return [x + px + nx * out, py + ny * out + down * (0.004 * fold - 0.006 * Math.sin(q * 21 + 1)), z + q + 0.008 * down * Math.sin(q * 9 - 1), q, v * 0.7];
    },
    36,
    line.length - 1,
    true,
  );
}
export function sofa(B, w, d, c) {
  const t = c.st,
    a = 0.15;
  metal(B, "#3a3835", 0.5);
  for (const x of [-1, 1]) for (const z of [0.09, d - 0.09]) B.cyl(x * (w / 2 - 0.1), 0, z, 0.016, 0.1);
  cloth(B, t.sofa);
  B.cbox(0, 0.1, d / 2, w - 0.02, 0.2, d - 0.02, 0.04, 2);
  B.box(-w / 2, 0.12, 0, w, 0.6, 0.2, 0.075, 3);
  for (const x of [-w / 2, w / 2 - a]) B.box(x, 0.12, 0.02, a, 0.44, d - 0.03, 0.06, 3);
  const make = c.k % 3,
    iw = w - 2 * a,
    n = iw > 1.25 && make !== 1 ? 3 : make === 2 ? 1 : 2,
    cw = iw / n;
  const lite = mix(t.sofa, "#ffffff", 0.1);
  for (let i = 0; i < n; i++) {
    cloth(B, lite, i);
    B.box(-iw / 2 + i * cw + 0.004, 0.27, 0.17, cw - 0.008, 0.17, d - 0.17, 0.055, 3);
    if (make < 2) {
      B.push().move(-iw / 2 + (i + 0.5) * cw, 0.4, 0.235, 0);
      B.puff(0, 0, 0, cw * 0.97, 0.38, 0.2, 0.4, 0.55);
      B.pop();
    }
  }
  if (make === 2)
    for (let i = 0; i < 4; i++) {
      cloth(B, i % 2 ? t.accent : lite, i);
      B.push().move(-iw / 2 + ((i + 0.5) * iw) / 4, 0.42, 0.25, i % 2 ? 0.1 : -0.08);
      B.puff(0, 0, 0, iw / 4 + 0.05, 0.36, 0.17, 0.4, 0.6);
      B.pop();
    }
  if (make === 1) {
    cloth(B, t.throw, 7);
    overArm(B, w / 2 - a, a, 0.56, 0.06, 0.2, 0.36);
  }
  cloth(B, t.cushA, 3);
  B.push().move(-iw / 2 + 0.16, 0.43, 0.36, 0.35);
  B.puff(0, 0, 0, 0.4, 0.36, 0.15, 0.4, 0.6);
  B.pop();
  cloth(B, t.cushB, 4);
  B.push().move(iw / 2 - 0.16, 0.43, 0.36, -0.4);
  B.puff(0, 0, 0, 0.38, 0.34, 0.15, 0.4, 0.6);
  B.pop();
  c.block(-w / 2, 0, w / 2, d, 0.45);
  c.block(-w / 2, 0, w / 2, 0.2, 0.7);
}

export function bed(B, w, d, c) {
  const t = c.st,
    two = w > 1.2,
    wd = c.k % 2 ? t.wood : t.dark;
  wood(B, wd);
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [0.14, d - 0.12]) B.cbox(x, 0, z, 0.06, 0.12, 0.06, 0.008);
  B.box(-w / 2 - 0.02, 0.1, 0.02, w + 0.04, 0.15, d - 0.02, 0.015, 2);
  if (c.k % 3) {
    B.box(-w / 2 - 0.03, 0.1, 0, w + 0.06, 0.82, 0.045, 0.015, 2);
    for (let i = 1; i < (two ? 4 : 2); i++) B.paint(mix(wd, "#000000", 0.3), S.wood, 0.6).box(-w / 2 + (w * i) / (two ? 4 : 2) - 0.003, 0.3, 0.044, 0.006, 0.58, 0.004);
  } else {
    cloth(B, mix(t.accent, t.bed, 0.35));
    const n = two ? 4 : 2;
    for (let i = 0; i < n; i++) B.box(-w / 2 - 0.02 + ((w + 0.04) * i) / n + 0.003, 0.12, 0, (w + 0.04) / n - 0.006, 0.84, 0.09, 0.035, 3);
  }
  cloth(B, "#ece9e3");
  B.box(-w / 2 + 0.01, 0.24, 0.07, w - 0.02, 0.2, d - 0.1, 0.055, 3);
  const cover = (c.k >> 2) % 4;
  cloth(B, cover === 1 ? mix(t.throw, "#ffffff", 0.25) : cover === 3 ? mix(t.accent, "#ffffff", 0.45) : t.bed, 1);
  if (cover === 2) B.paint(mix(t.bed, t.throw, 0.22), S.rug, 0.95, 0, 2);
  B.drape(0, 0.5, w, d - 0.52, 0.485, 0.2, { r: 0.055, wave: 0.007, seed: c.k });
  cloth(B, mix(t.bed, "#ffffff", 0.5), 2);
  B.box(-w / 2 - 0.012, 0.45, 0.47, w + 0.024, 0.052, 0.2, 0.025, 3);
  if (cover === 0) {
    cloth(B, t.throw, 5);
    B.drape(0, d - 0.62, w + 0.02, 0.4, 0.5, 0.16, { r: 0.05, sides: [1, 1, 0, 0], wave: 0.005, seed: c.k + 2 });
  } else if (cover === 3) {
    cloth(B, t.throw, 5);
    B.push().move(w * 0.12, 0.488, d - 0.42, 0.3);
    B.box(-0.28, 0, -0.2, 0.56, 0.05, 0.38, 0.022, 3);
    B.box(-0.27, 0.046, -0.19, 0.54, 0.035, 0.36, 0.017, 3);
    B.pop();
  }
  const n = two ? 2 : 1,
    pw = Math.min(0.66, w / n - 0.1);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (w / n);
    cloth(B, "#f3f1ec", i);
    B.push().move(x, 0.43, 0.27, 0);
    B.puff(0, 0, 0, pw, 0.16, 0.38, 0.35, 0.5);
    B.pop();
    if (two || c.k % 2) {
      cloth(B, i ? t.cushA : t.accent, 6 + i);
      B.push().move(x * 0.82, 0.47, 0.42, i ? 0.12 : -0.1);
      B.puff(0, 0, 0, pw * 0.62, 0.17, 0.28, 0.38, 0.55);
      B.pop();
    }
  }
  c.block(-w / 2, 0, w / 2, d, 0.46);
}

export function lamp(B, c, x, y, z, h = 0.4) {
  const t = c.st;
  plain(B, c.k % 2 ? t.dark : t.cushB, 0.35);
  B.turn(x, z, [
    [0, y],
    [0.055, y],
    ...curve([
      [0.06, y + 0.01],
      [0.045, y + 0.05],
      [0.02, y + h * 0.45],
      [0.008, y + h * 0.5],
    ]),
    [0.008, y + h * 0.6],
  ]);
  B.paint("#ffedc8", S.glow, 0.9);
  B.turn(x, z, [
    [0.105, y + h * 0.52],
    [0.075, y + h],
    [0.07, y + h],
    [0.1, y + h * 0.52],
  ]);
  B.paint("#fff6dc", S.glow, 0.9).cyl(x, y + h * 0.6, z, 0.03, 0.08);
}
export function books(B, c, x, y, z, w, d, tilt) {
  const hue = [c.st.cushA, c.st.cushB, c.st.accent, "#e9e4d8", c.st.throw, "#3f4b55", c.st.rug2];
  let a = x,
    i = 0;
  while (a < x + w - 0.02) {
    const t = 0.018 + c.r() * 0.026,
      h = 0.17 + c.r() * 0.08;
    plain(B, hue[Math.floor(c.r() * hue.length)], 0.7);
    B.box(a, y, z, Math.min(t, x + w - a), h, d * (0.75 + c.r() * 0.2), 0.003);
    a += t + 0.002;
    if (tilt && ++i > 40) break;
  }
}
const stack = (B, c, x, y, z, turn = 0.2) => {
  B.push().move(x, y, z, turn);
  plain(B, c.st.cushB, 0.7);
  B.cbox(0, 0, 0, 0.2, 0.025, 0.15, 0.004);
  plain(B, "#f0ebe0", 0.7);
  B.cbox(0.005, 0.025, 0.004, 0.185, 0.02, 0.14, 0.004);
  B.pop();
};
const mug = (B, x, y, z, col = "#f4f1ea") => {
  plain(B, col, 0.25);
  B.turn(x, z, [
    [0, y],
    [0.03, y],
    [0.036, y + 0.01],
    [0.036, y + 0.08],
    [0.031, y + 0.08],
    [0.03, y + 0.02],
    [0, y + 0.02],
  ]);
  B.tube(
    curve([
      [x + 0.034, y + 0.065, z],
      [x + 0.058, y + 0.06, z],
      [x + 0.058, y + 0.03, z],
      [x + 0.034, y + 0.022, z],
    ]),
    0.005,
  );
};
export function vase(B, c, x, y, z, s = 1) {
  plain(B, c.k % 2 ? c.st.cushB : "#e8e3d8", 0.4);
  B.turn(x, z, [
    [0, y],
    ...curve([
      [0.035 * s, y],
      [0.06 * s, y + 0.06 * s],
      [0.055 * s, y + 0.11 * s],
      [0.025 * s, y + 0.16 * s],
      [0.03 * s, y + 0.19 * s],
    ]),
    [0.022 * s, y + 0.19 * s],
  ]);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1 + c.k,
      l = (0.2 + c.r() * 0.12) * s,
      X = x + Math.cos(a) * l * 0.4,
      Z = z + Math.sin(a) * l * 0.4,
      Y = y + 0.17 * s + l;
    plain(B, "#7d8b62", 0.8);
    B.tube(
      [
        [x, y + 0.15 * s, z],
        [(x + X) / 2, (y + 0.17 * s + Y) / 2 + 0.02, (z + Z) / 2],
        [X, Y, Z],
      ],
      0.003 * s,
    );
    B.paint(i % 2 ? "#f3e7d3" : c.st.throw, S.leaf, 0.8);
    B.puff(X, Y - 0.02 * s, Z, 0.055 * s, 0.06 * s, 0.055 * s, 1, 0.8);
  }
}

export function nightstand(B, w, d, c) {
  const t = c.st;
  wood(B, c.k % 2 ? t.wood : t.dark);
  B.cbox(0, 0.1, d / 2, w, 0.36, d, 0.012, 2);
  for (const x of [-1, 1]) for (const z of [0.05, d - 0.05]) B.cbox(x * (w / 2 - 0.04), 0, z, 0.03, 0.1, 0.03, 0.004);
  B.paint(mix(c.k % 2 ? t.wood : t.dark, "#ffffff", 0.08), S.wood, 0.5);
  for (const y of [0.125, 0.285]) B.cbox(0, y, d, w - 0.04, 0.145, 0.012, 0.004);
  metal(B);
  for (const y of [0.2, 0.36]) B.cbox(0, y, d + 0.012, 0.08, 0.01, 0.014, 0.004);
  lamp(B, c, -w * 0.12, 0.46, d * 0.42, 0.36);
  if (c.k % 2) stack(B, c, w * 0.2, 0.46, d * 0.62, 0.4);
  else mug(B, w * 0.26, 0.46, d * 0.7);
  c.block(-w / 2, 0, w / 2, d, 0.48);
}

export function chair(B, c) {
  // seat centred on 0, 0, back at -z
  const t = c.st;
  wood(B, t.chair);
  for (const x of [-0.17, 0.17]) {
    B.tube(
      [
        [x * 1.12, 0, -0.2],
        [x, 0.44, -0.165],
        [x, 0.802, -0.217],
      ],
      (t) => (t < 1 ? 0.014 : 0.01),
    );
    B.tube(
      [
        [x * 1.12, 0, 0.19],
        [x, 0.43, 0.16],
      ],
      0.014,
    );
    B.tube(
      [
        [x * 1.06, 0.2, -0.19],
        [x * 1.06, 0.2, 0.17],
      ],
      0.008,
    );
  }
  B.cbox(0, 0.415, 0, 0.4, 0.03, 0.39, 0.014, 2);
  cloth(B, t.seat, c.k);
  B.cbox(0, 0.44, 0.005, 0.37, 0.035, 0.35, 0.017, 3);
  wood(B, t.chair);
  B.grid((u, v) => [(u - 0.5) * 0.4, 0.64 + v * 0.17, -0.2 - 0.035 * Math.cos((u - 0.5) * 2.4) + v * -0.012 + 0.012], 8, 2, true);
  B.tube(
    Array.from({ length: 7 }, (_, i) => [(i / 6 - 0.5) * 0.4, 0.81, -0.2 - 0.035 * Math.cos((i / 6 - 0.5) * 2.4)]),
    0.011,
  );
}
export function dining(B, w, d, c) {
  // centred on 0, 0; the long side runs along x
  const t = c.st;
  wood(B, t.wood, 2);
  B.cbox(0, 0.7, 0, w, 0.032, d, 0.014, 2);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      B.tube(
        [
          [x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05)],
          [x * (w / 2 - 0.1), 0.7, z * (d / 2 - 0.1)],
        ],
        0.022,
      );
  B.cbox(0, 0.65, 0, w - 0.24, 0.05, 0.03, 0.004);
  B.cbox(-w / 2 + 0.11, 0.65, 0, 0.03, 0.05, d - 0.24, 0.004);
  B.cbox(w / 2 - 0.11, 0.65, 0, 0.03, 0.05, d - 0.24, 0.004);
  for (const x of [-0.23, 0.23])
    for (const z of [-1, 1])
      if (c.chairs[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]) {
        B.push().move(x * w, 0, z * (d / 2 + 0.1), z > 0 ? Math.PI : 0);
        B.move(0, 0, 0, (c.r() - 0.5) * 0.12);
        B.move(0, 0, 0.1 - (c.tuck?.[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)] ?? 0.1));
        chair(B, c);
        B.pop();
      }
  const set = (c.k >> 3) % 4;
  const plate = (x, z, r, col) => {
    plain(B, col, 0.22);
    B.turn(x, z, [
      [0, 0.737],
      [r * 0.55, 0.737],
      [r, 0.75],
      [r * 0.97, 0.753],
      [r * 0.6, 0.742],
      [0, 0.741],
    ]);
    B.paint(mix(t.cushB, col, 0.35), 0, 0.25);
    B.turn(
      x,
      z,
      [
        [r * 0.99, 0.7505],
        [r * 0.97, 0.7545],
        [r * 0.93, 0.7515],
      ],
      true,
    );
  };
  if (set < 2)
    for (const x of [-0.25, 0.25])
      for (const z of [-1, 1]) {
        const X = x * w,
          Z = z * (d / 2 - 0.15);
        cloth(B, set ? t.accent : t.rug2, 2);
        B.cbox(X, 0.732, Z, 0.36, 0.004, 0.24, 0.002);
        plate(X, Z, 0.1, set ? mix(t.accent, "#ffffff", 0.75) : "#f7f4ee");
        if (set) {
          plain(B, t.cushB, 0.35);
          B.turn(X, Z, [
            [0, 0.742],
            ...curve([
              [0.03, 0.742],
              [0.05, 0.755],
              [0.058, 0.775],
            ]),
            ...curve([
              [0.0555, 0.775],
              [0.047, 0.757],
              [0.028, 0.747],
              [0, 0.746],
            ]),
          ]);
        }
        plain(B, "#dfe9ec", 0.08);
        B.turn(X + 0.14, Z - z * 0.1, [
          [0, 0.736],
          [0.026, 0.736],
          [0.03, 0.82],
          [0.027, 0.82],
          [0.024, 0.742],
          [0, 0.742],
        ]);
        metal(B, "#c9cdcf", 0.3);
        for (const q of [-0.13, 0.13]) B.cbox(X + q, 0.736, Z, 0.012, 0.004, 0.16, 0.0018);
      }
  if (set === 2) {
    cloth(B, t.throw, 3);
    B.cbox(0, 0.732, 0, w * 0.94, 0.004, d * 0.32, 0.002);
    for (const x of [-0.28, 0.28]) {
      plain(B, "#efe8da", 0.85);
      B.cyl(x * w, 0.736, 0, 0.032, 0.11);
      B.paint("#fff0c9", S.glow, 0.8).cyl(x * w, 0.846, 0, 0.006, 0.02);
    }
  }
  if (set === 3) {
    plain(B, "#d6d9db", 0.35);
    B.push().move(-w * 0.22, 0.732, d * 0.1, 0.15);
    B.cbox(0, 0, 0, 0.33, 0.014, 0.23, 0.006, 2);
    plain(B, "#2b2e31", 0.5);
    B.cbox(0, 0.0142, -0.02, 0.28, 0.001, 0.12);
    B.push().move(0, 0.012, -0.115);
    B.grid((u, v) => [(u - 0.5) * 0.33, v * 0.21, -v * 0.07], 1, 1, true);
    B.pop();
    B.pop();
    mug(B, w * 0.02, 0.732, d * 0.22, t.cushB);
    stack(B, c, w * 0.27, 0.732, -d * 0.08, 0.4);
  }
  if (c.k % 2) vase(B, c, 0, 0.732, 0, 0.9);
  else {
    plain(B, t.cushB, 0.4);
    B.turn(0, 0, [
      [0, 0.732],
      ...curve([
        [0.05, 0.732],
        [0.105, 0.755],
        [0.13, 0.79],
      ]),
      ...curve([
        [0.126, 0.79],
        [0.1, 0.759],
        [0.05, 0.739],
        [0, 0.737],
      ]),
    ]);
    const F = ["#d98236", "#c9453a", "#e0b13c"];
    for (let i = 0; i < 4; i++) {
      plain(B, F[i % 3], 0.5);
      B.puff(Math.cos(i * 1.7) * 0.05, 0.755 + (i > 2 ? 0.03 : 0), Math.sin(i * 1.7) * 0.05, 0.07, 0.066, 0.07, 1, 1);
    }
  }
  c.block(-w / 2, -d / 2, w / 2, d / 2, 0.72, 0.2);
}
export function coffee(B, w, d, c, low) {
  // centred on 0, 0
  const t = c.st,
    h = low ? 0.33 : 0.36,
    round = Math.abs(w - d) < 0.12 && c.k % 2;
  wood(B, c.k % 3 ? t.wood : t.dark, 3);
  if (round) {
    const r = Math.min(w, d) / 2;
    B.cyl(0, h - 0.03, 0, r, 0.03, r, 0.01);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.5;
      B.tube(
        [
          [Math.cos(a) * r * 0.8, 0, Math.sin(a) * r * 0.8],
          [Math.cos(a) * r * 0.55, h - 0.03, Math.sin(a) * r * 0.55],
        ],
        0.016,
      );
    }
  } else {
    B.cbox(0, h - 0.035, 0, w, 0.035, d, 0.016, 3);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        B.tube(
          [
            [x * (w / 2 - 0.04), 0, z * (d / 2 - 0.04)],
            [x * (w / 2 - 0.08), h - 0.035, z * (d / 2 - 0.08)],
          ],
          0.015,
        );
    if (!low) B.cbox(0, 0.12, 0, w - 0.14, 0.016, d - 0.14, 0.005);
  }
  stack(B, c, -w * 0.14, h, d * 0.16, 0.5);
  mug(B, w * 0.2, h, -d * 0.12);
  if (Math.max(w, d) > 0.9) {
    B.push().move(w > d ? w * 0.26 : 0, h, w > d ? 0 : -d * 0.3);
    plant(B, c, 0.16, 3);
    B.pop();
  }
  c.block(-w / 2, -d / 2, w / 2, d / 2, h, 0.14);
}
export function zabuton(B, c, x, z, turn = 0, col = 0) {
  cloth(B, [c.st.cushA, c.st.cushB, c.st.throw, c.st.accent][col % 4], col);
  B.push().move(x, 0, z, turn);
  B.puff(0, 0, 0, 0.5, 0.09, 0.5, 0.22, 0.4);
  plain(B, "#efe8da", 0.8);
  B.cyl(0, 0.075, 0, 0.012, 0.012);
  B.pop();
}

export function rug(B, w, d, c, round) {
  const t = c.st;
  if (round) {
    cloth(B, t.rug2);
    B.cyl(0, 0.001, 0, w / 2, 0.012, w / 2, 0.004);
    B.paint(t.rug, S.rug, 0.95);
    B.cyl(0, 0.003, 0, w / 2 - 0.07, 0.013, w / 2 - 0.07, 0.003);
    return;
  }
  B.paint(t.rug2, S.rug, 0.95, 0, 1);
  B.cbox(0, 0.001, 0, w, 0.011, d, 0.005);
  B.paint(t.rug, S.rug, 0.95, 0, 2 + (c.k % 3));
  B.cbox(0, 0.003, 0, w - 0.12, 0.012, d - 0.12, 0.004);
  B.paint(t.rug2, S.fabric, 0.95);
  for (const x of [-1, 1])
    for (let i = 0; i < Math.round(d / 0.05); i++) B.box(x * (w / 2) + (x < 0 ? -0.04 : 0), 0.001, -d / 2 + ((i + 0.5) * d) / Math.round(d / 0.05) - 0.006, 0.04, 0.006, 0.012);
}

export function deskSet(B, w, d, c) {
  const t = c.st;
  wood(B, t.wood, 4);
  B.box(-w / 2, 0.7, 0, w, 0.03, d, 0.01, 2);
  metal(B, "#3a3835", 0.5);
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) {
    B.tube(
      [
        [x, 0, 0.04],
        [x, 0.7, 0.04],
      ],
      0.012,
    );
    B.tube(
      [
        [x, 0, d - 0.04],
        [x, 0.7, d - 0.04],
      ],
      0.012,
    );
    B.tube(
      [
        [x, 0.04, 0.04],
        [x, 0.04, d - 0.04],
      ],
      0.01,
    );
  }
  if (w > 0.85) {
    wood(B, t.wood, 5);
    B.box(w / 2 - 0.4, 0.56, 0.04, 0.36, 0.13, d - 0.08, 0.008);
    metal(B);
    B.cbox(w / 2 - 0.22, 0.62, d - 0.035, 0.1, 0.01, 0.014, 0.004);
  }
  plain(B, "#2a2c2f", 0.35);
  const m = Math.min(0.54, w * 0.55);
  B.cbox(-w * 0.06, 0.73, 0.13, 0.2, 0.01, 0.14, 0.004);
  B.cbox(-w * 0.06, 0.74, 0.12, 0.035, 0.14, 0.02, 0.004);
  B.cbox(-w * 0.06, 0.82, 0.1, m, m * 0.6, 0.022, 0.008, 2);
  B.paint("#6f9bb8", S.glow, 0.3).cbox(-w * 0.06, 0.832, 0.1115, m - 0.025, m * 0.6 - 0.025, 0.001);
  plain(B, "#e9e9e6", 0.5);
  B.cbox(-w * 0.06, 0.73, 0.3, 0.36, 0.014, 0.12, 0.005);
  B.cbox(-w * 0.06 + 0.24, 0.73, 0.3, 0.055, 0.02, 0.09, 0.009, 2);
  if (w > 0.8) {
    B.push().move(0, 0, 0);
    lamp(B, c, w / 2 - 0.12, 0.73, 0.13, 0.34);
    B.pop();
    mug(B, -w / 2 + 0.1, 0.73, d - 0.14, t.cushB);
  }
  c.block(-w / 2, 0, w / 2, d, 0.72, 0.2);
}
export function officeChair(B, c) {
  const t = c.st;
  metal(B, "#3a3c3f", 0.45);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566 + 0.3;
    B.tube(
      [
        [0, 0.075, 0],
        [Math.cos(a) * 0.24, 0.05, Math.sin(a) * 0.24],
      ],
      0.014,
    );
    plain(B, "#2b2c2e", 0.5).puff(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24, 0.05, 0.05, 0.05, 1, 1);
    metal(B, "#3a3c3f", 0.45);
  }
  B.cyl(0, 0.07, 0, 0.022, 0.34);
  cloth(B, t.seat, 2);
  B.cbox(0, 0.41, 0, 0.44, 0.07, 0.43, 0.035, 3);
  for (let i = -2; i < 3; i++) {
    B.push().move(i * 0.083, 0, -0.215 - 0.012 * (4 - i * i), -i * 0.16);
    B.box(-0.0455, 0.56, -0.02, 0.091, 0.38, 0.042, 0.018, 2);
    B.pop();
  }
  metal(B, "#3a3c3f", 0.45);
  B.tube(
    [
      [0, 0.42, -0.16],
      [0, 0.5, -0.27],
      [0, 0.74, -0.275],
    ],
    0.015,
  );
}

export function plant(B, c, h, kind = c.k % 3) {
  const t = c.st,
    pot = [t.cushB, "#efece5", t.dark, "#d9d3c7"][(c.k + kind) % 4],
    r = Math.min(0.15, 0.08 + h * 0.06) * (h < 0.3 ? 0.55 : 1),
    ph = h < 0.3 ? h * 0.42 : Math.min(0.3, h * 0.26);
  plain(B, pot, 0.55);
  B.turn(0, 0, [
    [0, 0],
    [r * 0.72, 0],
    [r * 0.76, 0.008],
    [r, ph],
    [r * 0.9, ph],
    [r * 0.88, ph - 0.03],
    [0, ph - 0.03],
  ]);
  plain(B, "#4d3b2d", 0.95);
  B.cyl(0, ph - 0.034, 0, r * 0.87, 0.006);
  const leaf = (x, y, z, a, L, W, up, bend, col) => {
    B.paint(col, S.leaf, 0.62);
    B.push().move(x, y, z, a);
    B.grid(
      (u, v) => {
        const g = up - (bend * v) / 2,
          w = W * Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.02) ** 0.72) * (u - 0.5);
        return [w, L * v * Math.sin(g) + Math.abs(u - 0.5) * W * 0.3 * (1 - v), L * v * Math.cos(g), u, v];
      },
      2,
      7,
      true,
    );
    B.pop();
  };
  const G = ["#5e7f4e", "#6d8f58", "#4c6e47", "#7e9c62"];
  if (kind === 1)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        q = r * 0.5 * Math.sqrt(i / 11);
      leaf(Math.sin(a) * q, ph - 0.03, Math.cos(a) * q, a, (h - ph) * (0.7 + c.r() * 0.35), 0.055 + h * 0.015, 1.38, 0.1, i % 3 ? "#5f7d50" : "#8ea56c");
    }
  else if (kind === 3)
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      leaf(0, ph - 0.02, 0, a, h * (0.5 + c.r() * 0.3), h * 0.2, 1.25 - i * 0.055, 0.7, G[i % 4]);
    }
  else {
    const n = kind === 2 ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const lean = n > 1 ? (k - 1) * 0.16 : 0.03,
        H = (h - ph) * (1 - k * 0.12);
      plain(B, "#7b6146", 0.8);
      B.tube(
        [
          [0, ph - 0.04, 0],
          [lean * 0.5, ph + H * 0.45, lean * 0.2],
          [lean, ph + H * 0.82, -lean * 0.3],
        ],
        0.011,
      );
      const m = n > 1 ? 9 : 17;
      for (let i = 0; i < m; i++) {
        const f = 0.28 + (0.58 * i) / m,
          a = i * 2.4 + k;
        leaf(lean * f, ph + H * f, -lean * 0.3 * f, a, (0.17 + h * 0.11) * (1.15 - f * 0.45), (0.085 + h * 0.055) * (1.1 - f * 0.3), 0.75 + f * 0.5, 1.1, G[(i + k) % 4]);
      }
    }
  }
  c.block(-r, -r, r, r, h < 0.3 ? 0 : ph);
}

export function kitchen(B, w, d, c) {
  const t = c.st,
    D = d,
    top = 0.85,
    tiny = w < 1.25,
    kit = c.k % 4 === 1 ? t.wood : t.kit,
    sid = kit === t.wood ? S.wood : 0;
  plain(B, "#4b4a48", 0.7);
  B.box(-w / 2 + 0.02, 0, 0.02, w - 0.04, 0.09, D - 0.09);
  B.paint(mix(kit, "#000000", 0.12), sid, 0.5);
  const sl = w > 1.7 ? 0.62 : tiny ? 0.34 : 0.42,
    way = c.flip ? -1 : 1,
    sx = way * (w / 2 - sl / 2 - (w > 1.7 ? 0.32 : 0.1)),
    z0 = D * 0.2,
    z1 = D * 0.82; // the cabinet leaves room for the sink
  B.box(-w / 2, 0.08, 0, sx - sl / 2 + w / 2, 0.72, D - 0.035, 0.003);
  B.box(sx + sl / 2, 0.08, 0, w / 2 - sx - sl / 2, 0.72, D - 0.035, 0.003);
  B.box(sx - sl / 2, 0.08, 0, sl, 0.56, D - 0.035);
  B.box(sx - sl / 2, 0.6, z1, sl, 0.2, D - 0.035 - z1);
  B.box(sx - sl / 2, 0.6, 0, sl, 0.2, z0);
  const n = Math.max(2, Math.round(w / 0.48)),
    cw = w / n,
    fridge = c.mini ? (way > 0 ? 0 : n - 1) : -1; // A small fridge takes the place of the cabinet at the end.
  for (let i = 0; i < n; i++) {
    if (i === fridge) continue;
    const x = -w / 2 + i * cw;
    B.paint(kit, sid, 0.42, 0, i);
    if (i % 3 === 1)
      for (const [y, h] of [
        [0.09, 0.26],
        [0.36, 0.23],
        [0.6, 0.19],
      ]) {
        B.box(x + 0.004, y, D - 0.035, cw - 0.008, h - 0.008, 0.018, 0.003);
        metal(B, t.steel);
        B.cbox(x + cw / 2, y + h - 0.05, D - 0.012, cw * 0.5, 0.01, 0.016, 0.004);
        B.paint(kit, sid, 0.42, 0, i);
      }
    else {
      B.box(x + 0.004, 0.09, D - 0.035, cw - 0.008, 0.692, 0.018, 0.003);
      metal(B, t.steel);
      B.cbox(x + cw / 2, 0.735, D - 0.012, cw * 0.5, 0.01, 0.016, 0.004);
    }
  }
  B.paint(mix(kit, "#000000", 0.3), sid, 0.6);
  for (let i = 1; i < n; i++) B.box(-w / 2 + i * cw - 0.002, 0.1, -0.0012, 0.004, 0.68, 0.0014);
  if (c.mini) {
    const x = -w / 2 + (fridge + 0.5) * cw;
    plain(B, "#e9ebeb", 0.3);
    B.cbox(x, 0.09, D - 0.0205, cw - 0.008, 0.692, 0.029, 0.012, 2);
    metal(B, "#b8bcbe", 0.25);
    B.cbox(x + way * (cw / 2 - 0.05), 0.5, D + 0.002, 0.014, 0.2, 0.02, 0.006);
    plain(B, "#c3c8ca", 0.4);
    B.cbox(x, 0.1, D - 0.004, cw - 0.07, 0.05, 0.004);
  }
  // Worktop, left open where the sink sits.
  B.paint(t.counter, S.stone, 0.28);
  for (const [a, b, e, f] of [
    [-w / 2, 0, sx - sl / 2 + w / 2, D],
    [sx + sl / 2, 0, w / 2 - sx - sl / 2, D],
    [sx - sl / 2, 0, sl, z0],
    [sx - sl / 2, z1, sl, D - z1],
  ])
    if (e > 0.005) B.box(a, top - 0.035, b, e, 0.035, f);
  metal(B, "#cfd3d4", 0.48);
  const zc = (z0 + z1) / 2,
    sd = z1 - z0;
  B.loft(
    [
      rr(sl + 0.02, sd + 0.02, 0.05, top + 0.003, sx, zc),
      rr(sl - 0.02, sd - 0.02, 0.05, top + 0.003, sx, zc),
      rr(sl - 0.03, sd - 0.03, 0.05, top - 0.02, sx, zc),
      rr(sl - 0.05, sd - 0.05, 0.05, top - 0.15, sx, zc),
      rr(sl - 0.1, sd - 0.1, 0.04, top - 0.16, sx, zc),
    ],
    { end: true, flip: false },
  );
  metal(B, "#8d9294", 0.4);
  B.cyl(sx, top - 0.162, zc, 0.03, 0.006);
  metal(B, t.chrome, 0.12);
  B.cyl(sx, top, z0 - 0.035, 0.022, 0.02);
  B.tube(
    [
      [sx, top, z0 - 0.035],
      ...curve([
        [sx, top + 0.2, z0 - 0.035],
        [sx, top + 0.262, z0 - 0.01],
        [sx, top + 0.28, z0 + 0.045],
        [sx, top + 0.24, z0 + 0.1],
      ]),
    ],
    0.011,
  );
  B.tube(
    [
      [sx + 0.02, top + 0.05, z0 - 0.035],
      [sx + 0.075, top + 0.075, z0 - 0.03],
    ],
    0.006,
  );
  // Hob.
  const hw = tiny ? 0.3 : w > 1.7 ? 0.58 : 0.5,
    hx = way * (-w / 2 + 0.1 + hw / 2);
  plain(B, "#1d1f21", 0.12);
  B.cbox(hx, top, D * 0.52, hw, 0.012, D * 0.72, 0.006, 2);
  const rings = tiny
    ? [[0, 0]]
    : w > 1.7
      ? [
          [-0.14, 0.06],
          [0.14, 0.06],
          [0, -0.12],
        ]
      : [
          [-0.12, 0],
          [0.12, 0],
        ];
  for (const [a, b] of rings) {
    plain(B, "#5a5e61", 0.3);
    B.turn(
      hx + a,
      D * 0.52 + b,
      [
        [0.085, top + 0.0121],
        [0.085, top + 0.0135],
        [0.078, top + 0.0135],
        [0.078, top + 0.0121],
      ],
      true,
    );
  }
  const [pa, pb] = rings[0];
  if (c.k % 2) {
    plain(B, t.cushB, 0.3);
    B.turn(hx + pa, D * 0.52 + pb, [
      [0, top + 0.013],
      [0.085, top + 0.013],
      [0.092, top + 0.025],
      [0.092, top + 0.11],
      [0.095, top + 0.115],
      [0.09, top + 0.118],
      [0, top + 0.135],
    ]);
    plain(B, t.dark, 0.5).cyl(hx + pa, top + 0.13, D * 0.52 + pb, 0.014, 0.022);
    for (const s of [-1, 1]) plain(B, t.cushB, 0.3).cbox(hx + pa + s * 0.105, top + 0.085, D * 0.52 + pb, 0.035, 0.014, 0.05, 0.006);
  } else {
    metal(B, t.steel, 0.22);
    B.turn(hx + pa, D * 0.52 + pb, [
      [0, top + 0.013],
      [0.075, top + 0.013],
      ...curve([
        [0.08, top + 0.017],
        [0.085, top + 0.035],
        [0.075, top + 0.095],
        [0.045, top + 0.127],
        [0, top + 0.137],
      ]),
    ]);
    plain(B, "#2b2c2e", 0.5);
    B.tube(
      curve([
        [hx + pa - 0.06, top + 0.115, D * 0.52 + pb],
        [hx + pa - 0.05, top + 0.175, D * 0.52 + pb],
        [hx + pa, top + 0.2, D * 0.52 + pb],
        [hx + pa + 0.05, top + 0.175, D * 0.52 + pb],
        [hx + pa + 0.06, top + 0.115, D * 0.52 + pb],
      ]),
      0.007,
    );
    metal(B, t.steel, 0.22).tube(
      [
        [hx + pa + 0.07, top + 0.06, D * 0.52 + pb],
        [hx + pa + 0.13, top + 0.12, D * 0.52 + pb],
      ],
      (t) => 0.015 - 0.006 * t,
    );
  }
  const free0 = way > 0 ? hx + hw / 2 + 0.04 : sx + sl / 2 + 0.03,
    free1 = way > 0 ? sx - sl / 2 - 0.03 : hx - hw / 2 - 0.04;
  if (free1 - free0 > 0.2) {
    const m = (free0 + free1) / 2;
    wood(B, t.wood, 7);
    B.push().move(m, top, D * 0.58, 0.12);
    const pr = (c.k >> 2) % 3;
    if (pr === 0) {
      B.cbox(0, 0, 0, Math.min(0.32, free1 - free0 - 0.02), 0.018, 0.22, 0.007, 2);
      plain(B, "#7e9c52", 0.7).puff(-0.04, 0.018, 0.01, 0.08, 0.05, 0.07, 0.8, 0.9);
      plain(B, "#d9843b", 0.6).tube(
        [
          [0.02, 0.032, 0.06],
          [0.1, 0.028, -0.05],
        ],
        0.013,
      );
    } else if (pr === 1) {
      plain(B, "#e9e7e2", 0.3);
      B.cbox(0, 0, -0.06, 0.22, 0.17, 0.24, 0.05, 3);
      plain(B, "#50555a", 0.4);
      B.cbox(0, 0.172, -0.06, 0.1, 0.008, 0.05, 0.004);
    } else {
      plain(B, "#d9d5cc", 0.4);
      B.cbox(0, 0, -0.1, 0.2, 0.2, 0.13, 0.02, 2);
      plain(B, "#2b2d30", 0.5);
      B.cbox(0, 0.197, -0.1, 0.15, 0.006, 0.03, 0.002);
      plain(B, t.cushB, 0.4);
      B.turn(0.02, 0.1, [
        [0, 0],
        [0.045, 0],
        [0.05, 0.07],
        [0.046, 0.07],
        [0.04, 0.008],
        [0, 0.008],
      ]);
    }
    B.pop();
  }
  if (w > 1.4) {
    const x = free1 - 0.02;
    for (const [q, col, h] of [
      [0, "#8a9a5b", 0.2],
      [0.07, t.cushB, 0.17],
      [0.135, "#efece5", 0.13],
    ])
      if (x - q > free0) {
        plain(B, col, 0.25);
        B.turn(x - q, 0.06, [
          [0, top],
          [0.026, top],
          [0.028, top + 0.01],
          [0.028, top + h * 0.62],
          [0.012, top + h * 0.8],
          [0.012, top + h],
          [0, top + h],
        ]);
      }
  }
  onWall(B, c, () => {
    B.paint(mix(t.counter, "#ffffff", 0.3), S.walltile, 0.22);
    B.box(-w / 2, top, 0.001, w, c.plain ? 0.1 : tiny ? 0.4 : 0.55, 0.008);
    metal(B, "#d4d7d8", 0.3);
    if (c.plain) return;
    const hoodW = Math.min(hw + 0.06, 0.6);
    B.cbox(hx, 1.5, 0.19, hoodW, 0.06, 0.38, 0.01, 2);
    B.cbox(hx, 1.555, 0.12, hoodW * 0.62, 0.6, 0.24, 0.01);
    if (!tiny) {
      const x0 = way > 0 ? hx + hoodW / 2 + 0.01 : -w / 2,
        W = way > 0 ? w / 2 - x0 : hx - hoodW / 2 - 0.01 - x0,
        m = Math.max(1, Math.round(W / 0.5));
      B.paint(kit, sid, 0.42);
      for (let i = 0; i < m; i++) B.box(x0 + (i * W) / m + 0.003, 1.5, 0, W / m - 0.006, 0.64, 0.33, 0.005);
      metal(B, t.steel);
      for (let i = 0; i < m; i++) B.cbox(x0 + ((i + 0.5) * W) / m, 1.51, 0.335, 0.1, 0.01, 0.012, 0.004);
    }
  });
  c.block(-w / 2, 0, w / 2, D, top);
}
export function fridge(B, w, d, c) {
  const h = w < 0.52 ? 1.2 : 1.66,
    shade = c.small && c.k % 3 === 2 ? 0 : c.k % 3,
    col = ["#eceeee", "#cfd3d5", "#6b7175"][shade],
    m = shade === 1 ? 0.4 : 0;
  plain(B, "#3a3b3c", 0.7);
  B.cbox(0, 0, d / 2, w - 0.04, 0.04, d - 0.06);
  B.paint(col, 0, m ? 0.5 : 0.32, m * 0.6);
  B.cbox(0, 0.03, d / 2 - 0.02, w, h - 0.03, d - 0.05, 0.015, 2);
  const s = h * 0.36;
  for (const [y, k] of [
    [0.05, s - 0.01],
    [0.05 + s, h - s - 0.06],
  ]) {
    B.cbox(0, y, d - 0.025, w - 0.006, k - 0.006, 0.035, 0.012, 2);
    metal(B, "#b8bcbe", 0.25);
    B.cbox(-w / 2 + 0.055, y > 0.1 ? y + 0.08 : y + k - 0.3, d + 0.006, 0.014, 0.22, 0.02, 0.006);
    B.paint(col, 0, 0.32, m);
  }
  c.block(-w / 2, 0, w / 2, d, 1.3);
}
export function washer(B, w, d, c) {
  plain(B, "#e8e9e7", 0.4);
  B.cbox(0, 0, d / 2, w + 0.03, 0.05, d + 0.02, 0.015, 2);
  B.paint("#f6f7f7", 0, 0.28);
  B.cbox(0, 0.05, d / 2, w - 0.02, 0.84, d - 0.03, 0.035, 3);
  plain(B, "#d3d8da", 0.3);
  B.push().move(0, 0.47, d - 0.02);
  const ring = (r0, r1, z0, z1, col, ro, me = 0) => {
    B.paint(col, 0, ro, me);
    B.grid(
      (u, v) => {
        const a = u * Math.PI * 2,
          r = r0 + (r1 - r0) * v;
        return [Math.cos(a) * r, Math.sin(a) * r, z0 + (z1 - z0) * v];
      },
      sides(r0),
      1,
      true,
      true,
    );
  };
  ring(0.2, 0.17, 0, 0.022, "#cfd4d6", 0.22, 0.7);
  ring(0.17, 0.15, 0.022, 0.012, "#e9ecec", 0.25, 0.4);
  ring(0.151, 0, 0.012, 0.03, "#2c3a42", 0.06);
  B.pop();
  plain(B, "#2d3236", 0.25);
  B.cbox(0.1, 0.79, d - 0.012, w * 0.42, 0.055, 0.008, 0.003);
  metal(B);
  B.tube(
    [
      [-w * 0.27, 0.81, d - 0.02],
      [-w * 0.27, 0.81, d + 0.005],
      [-w * 0.27, 0.81, d + 0.008],
    ],
    (t) => (t < 1 ? 0.025 : 0.022),
  );
  plain(B, "#dfe3e4", 0.3);
  B.cbox(0, 0.888, d * 0.52, w - 0.1, 0.008, d - 0.16, 0.004);
  cloth(B, c.st.throw, 1);
  B.cbox(-0.08, 0.896, d * 0.42, 0.26, 0.035, 0.2, 0.014, 2);
  cloth(B, "#f3efe8", 2);
  B.cbox(-0.08, 0.93, d * 0.42, 0.25, 0.03, 0.19, 0.013, 2);
  onWall(B, c, () => {
    wood(B, c.st.wood);
    B.cbox(0, 1.42, 0.1, w, 0.022, 0.2, 0.004);
    for (const [x, col] of [
      [-0.16, "#7fa3b5"],
      [-0.05, "#f0ede6"],
      [0.07, c.st.cushB],
    ]) {
      plain(B, col, 0.35);
      B.turn(x, 0.1, [
        [0, 1.442],
        [0.04, 1.442],
        [0.042, 1.45],
        [0.04, 1.6],
        [0.018, 1.63],
        [0.018, 1.66],
        [0, 1.66],
      ]);
    }
  });
  c.block(-w / 2, 0, w / 2, d, 0.9);
}

export function vanity(B, w, d, c) {
  const t = c.st,
    h = 0.74;
  B.paint(c.k % 2 ? t.wood : mix(t.kit, "#ffffff", 0.2), c.k % 2 ? S.wood : 0, 0.45);
  B.box(-w / 2, 0.1, 0, w, h - 0.13, d - 0.02, 0.006);
  plain(B, "#55534f", 0.7).box(-w / 2 + 0.02, 0, 0.02, w - 0.04, 0.1, d - 0.08);
  const n = w > 0.75 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    B.paint(c.k % 2 ? mix(t.wood, "#ffffff", 0.06) : mix(t.kit, "#ffffff", 0.35), c.k % 2 ? S.wood : 0, 0.4, 0, i);
    B.box(-w / 2 + (i * w) / n + 0.003, 0.12, d - 0.02, w / n - 0.006, h - 0.17, 0.014, 0.003);
    metal(B);
    B.cbox(-w / 2 + ((i + 0.5) * w) / n, h - 0.1, d, 0.07, 0.009, 0.014, 0.004);
  }
  B.paint(mix(t.counter, "#ffffff", 0.4), S.stone, 0.25);
  B.box(-w / 2, h - 0.03, 0, w, 0.03, d, 0.006);
  const bw = Math.min(0.5, w - 0.08),
    bd = Math.min(0.34, d - 0.12),
    z = d * 0.56;
  ceramic(B);
  B.loft([
    oval(bw * 0.7, bd * 0.7, h, 0, z, 0.8),
    oval(bw * 0.96, bd * 0.96, h + 0.06, 0, z, 0.8),
    oval(bw, bd, h + 0.11, 0, z, 0.8),
    oval(bw - 0.025, bd - 0.025, h + 0.114, 0, z, 0.8),
    oval(bw - 0.06, bd - 0.06, h + 0.07, 0, z, 0.8),
    oval(bw * 0.5, bd * 0.5, h + 0.035, 0, z, 0.85),
    oval(0.05, 0.05, h + 0.032, 0, z, 1),
  ]);
  metal(B, "#aab0b2", 0.25).cyl(0, h + 0.032, z, 0.018, 0.004);
  metal(B, t.chrome, 0.1);
  B.tube(
    [
      [0, h, 0.05],
      ...curve([
        [0, h + 0.19, 0.05],
        [0, h + 0.232, 0.08],
        [0, h + 0.215, 0.14],
      ]),
    ],
    0.011,
  );
  if (w > 0.5) {
    plain(B, t.cushB, 0.3);
    B.turn(w / 2 - 0.07, 0.1, [
      [0, h],
      [0.028, h],
      [0.03, h + 0.01],
      [0.03, h + 0.1],
      [0.01, h + 0.115],
      [0.01, h + 0.14],
      [0, h + 0.14],
    ]);
  }
  onWall(B, c, () => {
    const mw = Math.min(w - 0.04, 0.9);
    metal(B, t.frame, 0.4);
    B.cbox(0, 1.06, 0.02, mw + 0.03, 0.83, 0.036, 0.01, 2);
    B.paint("#e4eef2", S.mirror, 0.3);
    B.cbox(0, 1.075, 0.038, mw, 0.8, 0.004);
    B.paint("#fff3d6", S.glow, 0.5);
    B.cbox(0, 1.93, 0.06, mw * 0.8, 0.03, 0.05, 0.01, 2);
  });
  c.block(-w / 2, 0, w / 2, d, h);
}
export function toilet(B, w, d, c) {
  ceramic(B);
  const W = Math.min(w, 0.42),
    tw = W * 0.92,
    L = d - 0.15;
  B.loft([
    rr(W * 0.56, L * 0.74, 0.09, 0, 0, 0.14 + L * 0.42),
    rr(W * 0.54, L * 0.72, 0.09, 0.03, 0, 0.14 + L * 0.42),
    rr(W * 0.58, L * 0.78, 0.12, 0.2, 0, 0.14 + L * 0.44),
    rr(W * 0.84, L * 0.96, 0.17, 0.35, 0, 0.12 + L * 0.5),
    rr(W * 0.88, L, 0.18, 0.39, 0, 0.12 + L * 0.5),
  ]);
  plain(B, "#ffffff", 0.16);
  B.loft([
    rr(W * 0.9, L * 1.0, 0.18, 0.392, 0, 0.12 + L * 0.5),
    rr(W * 0.93, L * 1.02, 0.19, 0.402, 0, 0.12 + L * 0.5),
    rr(W * 0.93, L * 1.02, 0.19, 0.42, 0, 0.12 + L * 0.5),
    rr(W * 0.88, L * 0.98, 0.18, 0.437, 0, 0.12 + L * 0.5),
    rr(W * 0.6, L * 0.7, 0.13, 0.444, 0, 0.12 + L * 0.5),
  ]);
  ceramic(B);
  B.box(-tw / 2, 0.36, 0.01, tw, 0.4, 0.17, 0.04, 3);
  B.box(-tw / 2 - 0.008, 0.755, 0.004, tw + 0.016, 0.03, 0.185, 0.012, 2);
  metal(B, "#dfe3e5", 0.15);
  B.cyl(0, 0.785, 0.09, 0.022, 0.008);
  onWall(B, c, () => {
    wood(B, c.st.wood);
    B.cbox(0, 1.25, 0.08, Math.max(0.4, W + 0.1), 0.02, 0.15, 0.004);
    for (const x of [-0.145, -0.037]) {
      // Around a tube of cardboard, which is open at the top.
      plain(B, "#faf8f4", 0.85);
      B.turn(x, 0.08, [
        [0.046, 1.27],
        [0.052, 1.276],
        [0.052, 1.364],
        [0.046, 1.37],
        [0.02, 1.37],
        [0.02, 1.272],
        [0, 1.272],
      ]);
      plain(B, "#b99f7c", 0.9);
      B.turn(x, 0.08, [
        [0, 1.271],
        [0.021, 1.271],
        [0.021, 1.3705],
        [0.0185, 1.3705],
        [0.0185, 1.274],
        [0, 1.274],
      ]);
    }
    B.push().move(0.15, 1.27, 0.08);
    plant(B, c, 0.2, 3);
    B.pop();
  });
  B.paint(c.st.throw, S.rug, 0.95);
  B.box(-W * 0.75, 0.002, 0.15 + L * 0.62, W * 1.5, 0.014, 0.3, 0.006);
  c.block(-W / 2, 0, W / 2, d, 0.44);
  c.block(-W / 2, 0, W / 2, 0.2, 0.78);
}
export function tub(B, w, d, c) {
  // filled in the frame it is given, any way round, centred on 0, 0
  ceramic(B);
  const h = 0.52,
    r = 0.05,
    cy = [w, d];
  B.loft([
    rr(w, d, r, 0),
    rr(w, d, r, h - 0.012),
    rr(w - 0.02, d - 0.02, r, h),
    rr(w - 0.11, d - 0.11, 0.16, h),
    rr(w - 0.14, d - 0.14, 0.16, h - 0.02),
    rr(w - 0.2, d - 0.2, 0.15, h - 0.28),
    rr(w - 0.27, d - 0.27, 0.13, 0.13),
    rr(w - 0.36, d - 0.36, 0.1, 0.11),
  ]);
  metal(B, "#c9cdcf", 0.2).cyl((cy[0] > cy[1] ? -1 : 0) * (w / 2 - 0.28), 0.11, (cy[0] > cy[1] ? 0 : -1) * (d / 2 - 0.28), 0.022, 0.005);
  c.water?.(rr(w - 0.165, d - 0.165, 0.15, h - 0.13));
  c.block(-w / 2, -d / 2, w / 2, d / 2, h);
}
export function shower(B, c) {
  onWall(B, c, () => {
    metal(B, "#d9dddf", 0.12);
    B.tube(
      [
        [0, 0.95, 0.05],
        [0, 1.95, 0.05],
      ],
      0.01,
    );
    B.cbox(0, 1, 0.04, 0.24, 0.05, 0.07, 0.02, 2);
    B.tube(
      [
        [0, 1.72, 0.07],
        [0, 1.8, 0.13],
        [0, 1.79, 0.17],
      ],
      0.012,
    );
    B.push().move(0, 1.755, 0.19);
    B.cyl(0, 0, 0, 0.055, 0.022, 0.04);
    B.pop();
    B.tube(
      curve([
        [0.02, 1.0, 0.08],
        [0.035, 0.8, 0.1],
        [0.075, 0.72, 0.12],
        [0.105, 0.82, 0.12],
        [0.07, 1.2, 0.11],
        [0.01, 1.7, 0.08],
      ]),
      0.006,
    );
    plain(B, "#e9ebea", 0.4);
    B.cbox(-0.3, 1.05, 0.06, 0.22, 0.012, 0.11, 0.004);
    for (const [x, col] of [
      [-0.36, "#7fa3b5"],
      [-0.29, "#efece5"],
      [-0.23, c.st.cushB],
    ]) {
      plain(B, col, 0.3);
      B.cyl(x, 1.062, 0.06, 0.024, 0.15);
    }
  });
}
export function stool(B, c) {
  plain(B, "#f1efe9", 0.4);
  B.turn(0, 0, [
    [0, 0.24],
    [0.13, 0.24],
    [0.145, 0.25],
    [0.15, 0.27],
    [0.13, 0.285],
    [0, 0.28],
  ]);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.785;
    B.tube(
      [
        [Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13],
        [Math.cos(a) * 0.1, 0.25, Math.sin(a) * 0.1],
      ],
      0.013,
    );
  }
  plain(B, c.st.throw, 0.4);
  B.turn(0.27, 0.05, [
    [0, 0],
    [0.085, 0],
    [0.115, 0.1],
    [0.108, 0.1],
    [0.08, 0.01],
    [0, 0.01],
  ]);
  c.block(-0.14, -0.14, 0.14, 0.14, 0.2);
}

const GARB = ["#38424d", "#e9e4da", "#8d9aa2", "#c4a27e", "#5b6b5a", "#b4553f", "#d8d3c6", "#6e5a7a", "#2f3133", "#a8bcc4"];
export function wardrobe(B, w, d, c) {
  // hanging clothes, a shelf with boxes, drawers below
  const t = c.st,
    h = 1.5,
    D = d - 0.02;
  wood(B, mix(t.wood, "#ffffff", 0.35));
  B.box(-w / 2, 0, 0.01, 0.022, h, D, 0.003);
  B.box(w / 2 - 0.022, 0, 0.01, 0.022, h, D, 0.003);
  B.box(-w / 2, 0, 0, w, h, 0.012);
  B.box(-w / 2, 0.05, 0.01, w, 0.02, D);
  if (w > 1.3) B.box(-0.011, 0.05, 0.01, 0.022, 1.44, D, 0.003);
  B.hide = 1.2;
  metal(B, "#aeb2b4", 0.3);
  B.tube(
    [
      [-w / 2 + 0.02, 1.4, d * 0.52],
      [w / 2 - 0.02, 1.4, d * 0.52],
    ],
    0.011,
  );
  let x = -w / 2 + 0.08;
  const gw = Math.min(0.46, D - 0.06),
    off = Math.floor(c.r() * 9);
  let i = 0;
  while (x < w / 2 - 0.07) {
    if (Math.abs(x) < 0.05 && w > 1.3) {
      x += 0.06;
      continue;
    }
    if (c.r() > 0.22) {
      const len = 0.55 + c.r() * 0.42,
        th = 0.028 + c.r() * 0.02;
      cloth(B, GARB[(i + off) % GARB.length], i);
      B.box(x - th / 2, 1.34 - len, d * 0.52 - gw / 2, th, len, gw, 0.014, 2);
      metal(B, "#8b8f91", 0.4);
      B.tube(
        [
          [x, 1.34, d * 0.52],
          [x, 1.4, d * 0.52],
        ],
        0.004,
      );
    }
    x += 0.052 + c.r() * 0.02;
    i++;
  }
  B.hide = null;
  const lots = Math.max(1, Math.floor((w - 0.08) / 0.34)),
    lw = (w - 0.08) / lots;
  for (let q = 0; q < lots; q++) {
    const x = -w / 2 + 0.04 + q * lw + 0.012,
      W = lw - 0.024,
      z = 0.05,
      L = D - 0.1,
      kind = (q + c.k) % 4; // baskets, lidded boxes, folded clothes
    if (kind === 0) {
      B.paint(mix(t.wood, "#ffffff", 0.15), S.rug, 0.9, 0, 5);
      B.box(x, 0.072, z, W, 0.17, L, 0.02, 2);
      cloth(B, t.throw, q);
      B.box(x + 0.02, 0.2, z + 0.02, W - 0.04, 0.055, L - 0.04, 0.025, 3);
    } else if (kind === 1) {
      cloth(B, mix(t.accent, "#ffffff", 0.3), q);
      B.box(x, 0.072, z, W, 0.15, L, 0.012, 2);
      cloth(B, mix(t.accent, "#ffffff", 0.1), q);
      B.box(x - 0.004, 0.215, z - 0.004, W + 0.008, 0.035, L + 0.008, 0.012, 2);
      plain(B, "#f6f3ec", 0.7);
      B.box(x + W / 2 - 0.045, 0.13, z + L, 0.09, 0.045, 0.002);
    } else
      for (let s = 0; s < 2; s++) {
        let y = 0.072;
        const n = 3 + Math.floor(c.r() * 2);
        for (let i = 0; i < n; i++) {
          const h = 0.038 + c.r() * 0.012;
          cloth(B, GARB[(i * 3 + q + s * 5 + off) % GARB.length], i);
          B.box(x + (s * W) / 2 + 0.004 + c.r() * 0.006, y, z + 0.02 + c.r() * 0.01, W / 2 - 0.014, h, L - 0.06, 0.018, 2);
          y += h;
        }
      }
  }
  c.block(-w / 2, 0, w / 2, d, 1.5);
}
export function shelving(B, w, d, c) {
  const t = c.st,
    h = 1.5;
  wood(B, mix(t.wood, "#ffffff", 0.3));
  for (const x of [-w / 2, w / 2 - 0.022]) B.box(x, 0, 0, 0.022, h, d, 0.003);
  for (const y of [0.06, 0.42, 0.78, 1.14, h - 0.02]) {
    wood(B, mix(t.wood, "#ffffff", 0.3));
    B.box(-w / 2, y, 0, w, 0.02, d, 0.003);
    let a = -w / 2 + 0.04;
    while (a < w / 2 - 0.12 && y < h - 0.1) {
      const bw = Math.min(0.14 + c.r() * 0.18, w / 2 - 0.04 - a),
        k = Math.floor(c.r() * 5);
      if (bw > 0.08 && k) {
        k > 2 ? cloth(B, [t.rug2, t.accent, "#efe9dc"][k % 3], k) : plain(B, ["#d9b98d", "#e9e6df", t.throw][k % 3], 0.7);
        B.box(a, y + 0.02, 0.03, bw, 0.15 + c.r() * 0.17, d - 0.08, 0.012, 2);
      }
      a += bw + 0.03;
    }
  }
  c.block(-w / 2, 0, w / 2, d, 1.5);
}
export function shoeCabinet(B, w, d, c) {
  const t = c.st,
    h = 0.88;
  wood(B, t.wood, 2);
  B.box(-w / 2, 0.08, 0, w, h - 0.08, d - 0.016, 0.008, 2);
  plain(B, "#4b4a48", 0.8).box(-w / 2 + 0.02, 0, 0.02, w - 0.04, 0.08, d - 0.06);
  const n = Math.max(1, Math.round(w / 0.42));
  for (let i = 0; i < n; i++) {
    wood(B, mix(t.wood, "#ffffff", 0.07), i + 3);
    B.box(-w / 2 + (i * w) / n + 0.003, 0.09, d - 0.016, w / n - 0.006, h - 0.115, 0.014, 0.003);
  }
  plain(B, "#e8e3d8", 0.4);
  B.turn(-w * 0.2, d / 2, [
    [0, h],
    ...curve([
      [0.04, h],
      [0.075, h + 0.014],
      [0.09, h + 0.035],
    ]),
    ...curve([
      [0.0865, h + 0.035],
      [0.071, h + 0.018],
      [0.04, h + 0.007],
      [0, h + 0.005],
    ]),
  ]);
  B.push().move(w * 0.22, h, d * 0.45);
  plant(B, c, 0.24, 3);
  B.pop();
  c.block(-w / 2, 0, w / 2, d, h);
}
// A pair of low shoes with laces, the toes at +z.
export function shoes(B, c, x, z, turn = 0, col = 0) {
  const upper = ["#3a4550", "#a7563a", "#d9d3c7", "#5b6b5a"][col % 4];
  B.push().move(x, 0, z, turn);
  for (const s of [-1, 1]) {
    // Slices of the shoe from the ground up: a heel, a wider ball and toes that turn in a little.
    const slice = (y, heel, toe, w) =>
      oval(w, toe - heel, y, 0, (heel + toe) / 2, 0.72).map(([px, , pz]) => {
        const q = (pz + 0.13) / 0.26;
        return [s * (0.055 - 0.02 * Math.max(0, q - 0.45) ** 2) + px * (0.78 + 0.22 * Math.sin((Math.min(1, q / 0.68) * Math.PI) / 2)), y, pz];
      });
    const cut = curve(
      [
        [0.02, -0.125, 0.124, 0.086],
        [0.036, -0.127, 0.122, 0.087],
        [0.05, -0.127, 0.108, 0.083],
        [0.06, -0.126, 0.08, 0.078],
        [0.072, -0.125, 0.045, 0.073],
        [0.084, -0.124, 0.015, 0.068],
        [0.09, -0.122, 0.004, 0.063],
      ],
      2,
    ).map((g) => slice(...g));
    plain(B, "#f2efe9", 0.7);
    B.loft([slice(0, -0.125, 0.125, 0.088), slice(0.004, -0.13, 0.13, 0.094), slice(0.021, -0.13, 0.13, 0.094), slice(0.025, -0.126, 0.126, 0.088)]);
    cloth(B, upper, 1);
    B.loft([...cut, slice(0.0905, -0.118, 0.001, 0.056)], { end: false });
    cloth(B, mix(upper, "#000000", 0.45), 2);
    B.loft([slice(0.0905, -0.118, 0.001, 0.056), slice(0.08, -0.117, 0.003, 0.055), slice(0.032, -0.115, 0.03, 0.06)]);
    plain(B, "#f2efe9", 0.8);
    for (const i of [6, 7, 8])
      B.tube(
        cut[i].slice(10, 22).map(([px, y, pz]) => [px, y + 0.002, pz + 0.001]),
        0.0022,
      );
  }
  B.pop();
}

export function tv(B, w, c) {
  const t = c.st,
    d = 0.38;
  wood(B, c.k % 2 ? t.dark : t.wood, 1);
  B.box(-w / 2, 0.1, 0, w, 0.32, d, 0.012, 2);
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [0.07, d - 0.07]) B.cyl(x, 0, z, 0.014, 0.1);
  const n = w > 1.3 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    wood(B, mix(c.k % 2 ? t.dark : t.wood, "#ffffff", 0.07), i);
    B.box(-w / 2 + 0.012 + (i * (w - 0.024)) / n + 0.003, 0.12, d - 0.004, (w - 0.024) / n - 0.006, 0.28, 0.012, 0.003);
  }
  const s = Math.min(w * 0.78, 1.12);
  plain(B, "#1b1d1f", 0.3);
  B.cbox(0, 0.42, 0.19, 0.3, 0.012, 0.16, 0.004);
  B.cbox(0, 0.43, 0.18, 0.06, 0.06, 0.03, 0.005);
  B.cbox(0, 0.47, 0.17, s, s * 0.565, 0.032, 0.008, 2);
  B.paint("#10161c", 0, 0.06);
  B.cbox(0, 0.482, 0.1872, s - 0.022, s * 0.565 - 0.024, 0.002);
  if (w > 1.2) {
    plain(B, "#2b2d30", 0.6);
    B.cbox(0, 0.42, 0.3, 0.5, 0.045, 0.06, 0.015, 2);
  }
  B.push().move(w / 2 - 0.12, 0.42, 0.2);
  plant(B, c, 0.2, 3);
  B.pop();
  c.block(-w / 2, 0, w / 2, d, 0.42);
}
export function bookcase(B, w, d, h, c) {
  const t = c.st;
  wood(B, c.k % 2 ? t.wood : t.dark);
  B.box(-w / 2, 0, 0, w, h, 0.014);
  for (const x of [-w / 2, w / 2 - 0.024]) B.box(x, 0, 0, 0.024, h, d, 0.004);
  const n = Math.round(h / 0.34);
  for (let i = 0; i <= n; i++) {
    const y = (i * (h - 0.022)) / n;
    wood(B, c.k % 2 ? t.wood : t.dark);
    B.box(-w / 2, y, 0, w, 0.022, d, 0.003);
    if (i === n) break;
    const s = c.r();
    if (s < 0.68) {
      books(B, c, -w / 2 + 0.035, y + 0.022, 0.03, (w - 0.07) * (0.45 + c.r() * 0.5), d - 0.06);
    } else {
      cloth(B, t.rug2, i);
      B.box(-w / 2 + 0.04, y + 0.022, 0.03, w * 0.42, 0.2, d - 0.07, 0.015, 2);
      vase(B, c, w * 0.24, y + 0.022, d * 0.5, 0.55);
    }
  }
  B.push().move(-w * 0.2, h, d / 2);
  plant(B, c, 0.26, 3);
  B.pop();
  c.block(-w / 2, 0, w / 2, d, h);
}
export function floorLamp(B, c) {
  metal(B, "#3a3835", 0.4);
  B.cyl(0, 0, 0, 0.13, 0.02);
  B.tube(
    [
      [0, 0.02, 0],
      [0, 1.32, 0],
    ],
    0.01,
  );
  B.paint("#ffedc8", S.glow, 0.9);
  B.turn(0, 0, [
    [0.17, 1.22],
    [0.13, 1.5],
    [0.122, 1.5],
    [0.162, 1.22],
  ]);
  B.paint("#fff6dc", S.glow, 0.9).cyl(0, 1.3, 0, 0.04, 0.1);
  c.block(-0.08, -0.08, 0.08, 0.08, 0.1);
}
export function chest(B, w, d, c) {
  const t = c.st,
    h = 0.78;
  wood(B, t.wood, 3);
  B.box(-w / 2, 0.1, 0, w, h - 0.1, d - 0.014, 0.01, 2);
  for (const x of [-1, 1]) for (const z of [0.05, d - 0.06]) B.cbox(x * (w / 2 - 0.05), 0, z, 0.035, 0.1, 0.035, 0.004);
  for (let i = 0; i < 3; i++)
    for (const s of w > 0.8 ? [-1, 1] : [0]) {
      wood(B, mix(t.wood, "#ffffff", 0.08), i);
      const dw = w > 0.8 ? w / 2 : w;
      B.cbox((s * w) / 4, 0.115 + i * 0.22, d - 0.014, dw - 0.014, 0.208, 0.014, 0.004);
      metal(B);
      B.cbox((s * w) / 4, 0.235 + i * 0.22, d + 0.004, 0.1, 0.01, 0.014, 0.004);
    }
  lamp(B, c, -w * 0.3, h, d * 0.45, 0.38);
  plain(B, t.frame, 0.5);
  B.push().move(w * 0.18, h, d * 0.35, -0.2);
  B.box(-0.1, 0, 0, 0.2, 0.26, 0.015, 0.004);
  B.paint(t.accent, 0, 0.7).box(-0.082, 0.018, 0.014, 0.164, 0.224, 0.003);
  B.pop();
  c.block(-w / 2, 0, w / 2, d, h);
}

export function art(B, w, h, c, y = 1.2) {
  onWall(B, c, () => {
    const t = c.st,
      q = c.k % 5;
    wood(B, q % 2 ? t.dark : t.wood);
    B.cbox(0, y, 0.012, w, h, 0.024, 0.005);
    plain(B, "#f8f5ee", 0.85);
    B.cbox(0, y + 0.016, 0.0245, w - 0.032, h - 0.032, 0.002);
    const m = 0.06,
      iw = w - 2 * m,
      ih = h - 2 * m,
      Z = 0.026;
    const pal = [t.cushB, t.throw, t.accent, t.cushA, t.rug2];
    if (q < 2) {
      B.paint(pal[0], 0, 0.85);
      B.push().move(0, y + h * 0.52, Z);
      disc(B, iw * 0.24, 0.002);
      B.pop();
      B.paint(pal[1], 0, 0.85).box(-iw / 2, y + m, Z, iw, ih * 0.3, 0.0015);
      B.paint(pal[2], 0, 0.85).box(-iw / 2, y + m + ih * 0.3, Z, iw, ih * 0.09, 0.0015);
    } else if (q < 4)
      for (let i = 0; i < 4; i++) {
        B.paint(pal[i], 0, 0.85);
        B.box(-iw / 2 + (i % 2) * iw * 0.52, y + m + (i > 1 ? ih * 0.54 : 0), Z, iw * 0.46, ih * (i % 3 ? 0.34 : 0.46), 0.0015);
      }
    else
      for (let i = 0; i < 5; i++) {
        B.paint(pal[i], 0, 0.85);
        B.box(-iw / 2, y + m + (i * ih) / 5, Z, iw * (1 - Math.abs(i - 2) * 0.22), ih / 5 - 0.02, 0.0015);
      }
  });
}
const disc = (B, r, z) =>
  B.grid(
    (u, v) => {
      const a = -u * Math.PI * 2;
      return [Math.cos(a) * r * (1 - v), Math.sin(a) * r * (1 - v), z];
    },
    sides(r),
    1,
    false,
    true,
  );
export function curtain(B, w, h, c, y0 = 0.02) {
  onWall(B, c, () => {
    B.hide = 1.25;
    cloth(B, c.st.curtain, 3);
    const n = Math.max(3, Math.round(w / 0.075));
    B.grid((u, v) => [(u - 0.5) * w, y0 + v * (h - y0), 0.028 * Math.sin(u * n * Math.PI * 2) * (1.1 - v * 0.35), u * w * 1.5, v * h], n * 7, 5, true);
    B.hide = null;
  });
}
export function aircon(B, c) {
  onWall(B, c, () => {
    B.paint("#fafaf8", 0, 0.35);
    B.cbox(0, 2.02, 0.11, 0.78, 0.27, 0.21, 0.045, 3);
    plain(B, "#d5d8d8", 0.5);
    B.cbox(0, 2.032, 0.19, 0.7, 0.014, 0.06, 0.004);
    B.paint("#8fd0a8", S.glow, 0.5).cbox(0.3, 2.1, 0.2155, 0.03, 0.006, 0.002);
  });
}
export function towel(B, c) {
  onWall(B, c, () => {
    metal(B, "#d9dddf", 0.15);
    B.tube(
      [
        [-0.2, 1.25, 0.06],
        [0.2, 1.25, 0.06],
      ],
      0.008,
    );
    cloth(B, c.st.throw, 2);
    B.cbox(0, 0.82, 0.062, 0.3, 0.445, 0.03, 0.013, 2);
  });
}
export function basket(B, c, r = 0.16, h = 0.34) {
  B.paint(mix(c.st.wood, "#ffffff", 0.15), S.rug, 0.9, 0, 5);
  B.turn(0, 0, [
    [0, 0],
    [r * 0.85, 0],
    [r * 0.9, 0.01],
    [r, h],
    [r * 0.92, h],
    [r * 0.85, h - 0.05],
    [0, h - 0.05],
  ]);
  cloth(B, "#f4f0e8", 1);
  B.puff(0, h - 0.1, 0, r * 1.7, 0.16, r * 1.7, 0.9, 0.8);
  c.block(-r, -r, r, r, h);
}
export function futon(B, w, d, c) {
  const t = c.st;
  cloth(B, "#f7f5f0");
  B.cbox(0, 0.005, (d - 0.06) / 2, w - 0.04, 0.08, d - 0.06, 0.035, 3); // smaller than the blanket, which hangs over it on three sides
  cloth(B, t.throw, 2);
  B.drape(0, 0.5, w, d - 0.52, 0.125, 0.1, { r: 0.035, wave: 0.008, seed: c.k });
  cloth(B, "#ffffff", 1);
  B.push().move(0, 0.075, 0.24);
  B.puff(0, 0, 0, 0.52, 0.13, 0.32, 0.35, 0.5);
  B.pop();
  c.block(-w / 2, 0, w / 2, d, 0.12);
}
// A small pot with its handle at the side, as green tea is poured from. The spout points to +x and the handle to +z.
function teapot(B) {
  const glaze = () => plain(B, "#3f5a57", 0.3);
  glaze();
  B.turn(0, 0, [
    [0, 0],
    [0.04, 0],
    [0.041, 0.004],
    ...curve([
      [0.043, 0.005],
      [0.062, 0.02],
      [0.07, 0.042],
      [0.063, 0.064],
      [0.044, 0.078],
    ]),
    [0.044, 0.081],
    [0.041, 0.081],
    [0.04, 0.078],
  ]);
  // The lid sits inside the rim.
  B.turn(0, 0, [
    [0.039, 0.077],
    ...curve([
      [0.039, 0.081],
      [0.025, 0.088],
      [0.007, 0.091],
    ]),
    ...curve([
      [0.0055, 0.094],
      [0.0105, 0.1],
      [0.0095, 0.106],
      [0, 0.109],
    ]),
  ]);
  const spout = curve([
    [0.055, 0.034, 0],
    [0.082, 0.047, 0],
    [0.096, 0.066, 0],
    [0.111, 0.08, 0],
  ]);
  B.tube(spout, (t) => 0.0165 - 0.0095 * t ** 0.7);
  B.tube(
    [
      [0, 0.05, 0.06],
      [0, 0.056, 0.085],
      [0, 0.066, 0.124],
      [0, 0.0668, 0.127],
    ],
    (t) => (t < 1 ? 0.0105 + 0.0055 * t : 0.0112),
  );
  // The opening of the spout
  const [[x0, y0], [x1, y1]] = spout.slice(-2),
    l = Math.hypot(x1 - x0, y1 - y0);
  plain(B, "#1c2726", 0.8);
  B.tube(
    [
      [x0, y0, 0],
      [x1 + ((x1 - x0) / l) * 0.0004, y1 + ((y1 - y0) / l) * 0.0004, 0],
    ],
    0.005,
  );
}
function teacup(B) {
  plain(B, "#e9e3d5", 0.3);
  B.turn(0, 0, [
    [0, 0.002],
    [0.017, 0.002],
    [0.018, 0],
    [0.02, 0],
    [0.0205, 0.005],
    ...curve([
      [0.022, 0.006],
      [0.03, 0.017],
      [0.0335, 0.035],
      [0.0345, 0.056],
    ]),
    [0.0335, 0.0572],
    [0.0322, 0.056],
    ...curve([
      [0.0312, 0.035],
      [0.027, 0.018],
      [0.016, 0.01],
      [0, 0.008],
    ]),
  ]);
  plain(B, "#99975a", 0.12);
  B.turn(0, 0, [
    [0.0318, 0.044],
    [0, 0.0442],
  ]);
}
export function chabudai(B, s, c) {
  const t = c.st;
  wood(B, t.dark, 2);
  if (c.k % 2) B.cyl(0, 0.29, 0, s / 2, 0.035, s / 2, 0.012);
  else B.cbox(0, 0.29, 0, s, 0.035, s * 0.8, 0.014, 2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) B.cbox(x * s * 0.3, 0, z * s * 0.25, 0.05, 0.29, 0.05, 0.008);
  B.push().move(-0.02, 0.325, 0.02);
  teapot(B);
  B.pop();
  for (const [x, z] of [
    [0.18, -0.12],
    [-0.2, 0.14],
  ]) {
    B.push().move(x, 0.325, z);
    teacup(B);
    B.pop();
  }
  c.block(-s / 2, -s * 0.4, s / 2, s * 0.4, 0.32, 0.12);
}
// One stroke of a brush on paper, flat and facing +z, with round ends. Its points are [x, y, half the width].
function stroke(B, line) {
  const pts = curve(line, 8),
    far = [0];
  for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const long = far.at(-1),
    [r0, r1] = [pts[0][2], pts.at(-1)[2]],
    round = Array.from({ length: 7 }, (_, i) => 1 - Math.cos((i * Math.PI) / 12)),
    stops = [...round.map((q) => q * r0), ...far.filter((q) => q > r0 * 1.1 && q < long - r1 * 1.1), ...round.map((q) => long - q * r1).reverse()];
  B.grid(
    (u, v) => {
      const q = stops[Math.round(u * (stops.length - 1))],
        i = Math.max(
          1,
          far.findIndex((f) => f >= q - 1e-9),
        ),
        [a, b] = [pts[i - 1], pts[i]],
        [x, y, r] = a.map((p, k) => p + ((b[k] - p) * (q - far[i - 1])) / (far[i] - far[i - 1])),
        e = Math.min(1, q / r0, (long - q) / r1),
        k = ((v - 0.5) * 2 * r * Math.sqrt(Math.max(0.005, e * (2 - e)))) / (far[i] - far[i - 1]);
      return [x + (b[1] - a[1]) * k, y - (b[0] - a[0]) * k, 0];
    },
    stops.length - 1,
    1,
  );
}
export function alcove(B, c, w) {
  onWall(B, c, () => {
    cloth(B, "#e7dcc3", 1);
    B.cbox(0, 0.75, 0.008, 0.4, 1.15, 0.008);
    plain(B, "#fbf8ef", 0.9);
    B.cbox(0, 0.95, 0.0135, 0.32, 0.74, 0.003);
    wood(B, "#5b3b28");
    for (const y of [0.74, 1.9])
      B.push()
        .move(0, y, 0.012)
        .tube(
          [
            [-0.22, 0, 0],
            [0.22, 0, 0],
          ],
          0.011,
        )
        .pop();
    // 山, "mountain", in brush strokes: a line of points and how wide the brush is there. Below it stands the writer's red seal.
    B.push().move(0, 1.42, 0.0155);
    B.paint("#2d2f31", 0, 0.9);
    for (const line of [
      [
        [-0.006, 0.118, 0.012],
        [0.004, 0.098, 0.0165],
        [0.002, 0.03, 0.012],
        [0.001, -0.07, 0.0135],
      ],
      [
        [-0.104, 0.036, 0.009],
        [-0.094, 0.018, 0.0145],
        [-0.092, -0.03, 0.0115],
        [-0.088, -0.076, 0.0135],
      ],
      [
        [-0.091, -0.068, 0.0125],
        [-0.03, -0.07, 0.0105],
        [0.04, -0.067, 0.0105],
        [0.096, -0.062, 0.0125],
      ],
      [
        [0.084, 0.05, 0.01],
        [0.096, 0.03, 0.016],
        [0.095, -0.03, 0.0125],
        [0.093, -0.098, 0.0125],
      ],
    ])
      stroke(B, line);
    B.paint("#b3382c", 0, 0.9).cbox(-0.09, -0.29, 0, 0.026, 0.028, 0.001);
    B.pop();
  });
}

export function car(B, w, L, c) {
  // nose at +z, centred on 0, 0
  const col = ["#f1f1ee", "#8fa6b3", "#c9ccce", "#a7563a", "#56636c", "#9fb09a"][c.k % 6],
    line = mix(col, "#000000", 0.55),
    body = (y, W, l, r, z = 0) => rr(W, l, r, y, 0, z),
    hw = w / 2,
    F = L * 0.31,
    R = -L * 0.3,
    paint = () => B.paint(col, 0, 0.24, 0.1),
    dark = () => plain(B, "#24272a", 0.6);
  dark();
  B.loft([body(0.14, w - 0.16, L - 0.3, 0.3), body(0.3, w - 0.06, L - 0.12, 0.34)], { start: true });
  paint();
  // The body, as height, width, length and corners.
  const shell = [
    [0.24, w - 0.08, L - 0.1, 0.34],
    [0.34, w - 0.01, L - 0.02, 0.4],
    [0.6, w, L, 0.42],
    [0.78, w - 0.04, L - 0.06, 0.42],
    [0.88, w - 0.14, L - 0.22, 0.42],
    [0.9, w - 0.3, L - 0.5, 0.4],
  ];
  B.loft(shell.map((g) => body(...g)));
  // A lamp lies on the body's own skin and bends around the corner with it. "along" runs from where the corner begins, over the nose (end = 1)
  // or the tail (-1), to the side "s".
  const lamp = (s, end, along, high, long, tall, out) =>
    B.grid(
      (u, v) => {
        const a = -s * end * u * Math.PI * 2,
          bow = (q) => Math.sign(q) * Math.abs(q) ** 0.75,
          y = high + bow(Math.sin(a)) * (1 - v) * tall,
          i = shell.findIndex((g) => g[0] > y),
          [, W, l, r] = shell[i].map((q, k) => q + ((shell[i - 1][k] - q) * (shell[i][0] - y)) / (shell[i][0] - shell[i - 1][0])),
          m = along + bow(Math.cos(a)) * (1 - v) * long,
          t = Math.max(0, m) / r,
          far = r + 0.001 + out * Math.sqrt(1 - (1 - v) ** 4);
        return [s * (W / 2 - r + Math.min(0, m) + far * Math.sin(t)), y, end * (l / 2 - r + far * Math.cos(t))];
      },
      sides(long),
      5,
      false,
      true,
    );
  B.paint("#3a4a54", 0, 0.1, 0.1);
  // The windows all around, as height, width, length, corners and middle.
  const glass = [
    [0.86, w - 0.16, L * 0.66, 0.36, -L * 0.06],
    [1.02, w - 0.2, L * 0.61, 0.34, -L * 0.07],
    [1.34, w - 0.36, L * 0.47, 0.3, -L * 0.085],
  ];
  B.loft(glass.map((g) => body(...g)));
  paint();
  B.loft([
    body(1.325, w - 0.35, L * 0.478, 0.3, -L * 0.085),
    body(1.37, w - 0.37, L * 0.462, 0.3, -L * 0.085),
    body(1.41, w - 0.5, L * 0.4, 0.28, -L * 0.085),
    body(1.42, w - 0.8, L * 0.3, 0.2, -L * 0.085),
  ]);
  const side = (y) => hw - (y > 0.6 ? (y - 0.6) * 0.16 : 0) + 0.0025; // how far out the flank is at a height
  for (const s of [-1, 1]) {
    paint();
    // The posts between the windows lean with the glass: one in each corner of it, and one between the doors.
    for (const end of [1, -1])
      B.tube(
        glass.map(([y, W, l, r, z]) => [s * (W / 2 - r + r * Math.cos(0.7)), y, z + end * (l / 2 - r + r * Math.sin(0.7))]),
        0.024,
      );
    B.tube(
      glass.map(([y, W]) => [(s * W) / 2, y, -L * 0.06]),
      0.024,
    );
    for (const z of [F, R]) {
      dark();
      B.push().move(s * (hw - 0.004), 0.31, z, (s * Math.PI) / 2);
      B.grid(
        (u, v) => {
          const a = -u * Math.PI * 2,
            r = 0.365 - v * 0.07;
          return [Math.cos(a) * r, Math.max(-0.13, Math.sin(a) * r), 0.008];
        },
        sides(0.365),
        1,
        true,
        true,
      );
      B.pop();
      plain(B, "#1f2021", 0.85);
      B.push().move(s * (hw - 0.09), 0.31, z, (s * Math.PI) / 2);
      wheel(B);
      B.pop();
    }
    plain(B, line, 0.6);
    for (const z of [L * 0.15, -L * 0.06, -L * 0.235])
      B.tube(
        [
          [s * side(0.36), 0.36, z],
          [s * side(0.6), 0.6, z],
          [s * side(0.84), 0.84, z],
        ],
        0.0045,
      );
    for (const [a, b, y] of [
      [L * 0.15, -L * 0.235, 0.36],
      [L * 0.15, -L * 0.235, 0.845],
    ])
      B.tube(
        [
          [s * side(y), y, a],
          [s * side(y), y, b],
        ],
        0.0045,
      );
    B.paint("#d5d9db", 0, 0.25, 0.7);
    for (const z of [-L * 0.02, -L * 0.2])
      B.tube(
        [
          [s * (side(0.72) + 0.012), 0.72, z],
          [s * (side(0.72) + 0.012), 0.72, z - 0.13],
        ],
        0.009,
      );
    paint();
    B.tube(
      [
        [s * (hw - 0.1), 0.9, L * 0.165],
        [s * (hw + 0.05), 0.93, L * 0.165],
      ],
      0.016,
    );
    B.puff(s * (hw + 0.07), 0.885, L * 0.165, 0.16, 0.11, 0.09, 0.5, 0.7);
    dark();
    lamp(s, 1, 0.17, 0.62, 0.17, 0.082, 0.006);
    lamp(s, -1, 0.27, 0.65, 0.13, 0.107, 0.006);
    B.paint("#fff8e6", S.glow, 0.2);
    lamp(s, 1, 0.17, 0.62, 0.155, 0.067, 0.016);
    B.paint("#c2352b", 0, 0.15);
    lamp(s, -1, 0.27, 0.65, 0.115, 0.092, 0.016);
  }
  dark();
  B.cbox(0, 0.5, L / 2 - 0.02, w * 0.42, 0.11, 0.05, 0.03, 2);
  B.cbox(0, 0.28, L / 2 - 0.03, w * 0.6, 0.12, 0.06, 0.03, 2);
  B.paint("#c9cdcf", 0, 0.25, 0.8);
  for (const y of [0.525, 0.555, 0.585]) B.cbox(0, y, L / 2 + 0.006, w * 0.38, 0.008, 0.006);
  plain(B, "#f4f3ee", 0.5);
  B.cbox(0, 0.5, -L / 2 - 0.004, 0.33, 0.16, 0.02, 0.004);
  B.cbox(0, 0.34, L / 2 + 0.004, 0.33, 0.1, 0.02, 0.004);
  plain(B, line, 0.6);
  B.tube(
    [
      [-w * 0.33, 0.905, L * 0.235],
      [0, 0.915, L * 0.25],
      [w * 0.33, 0.905, L * 0.235],
    ],
    0.005,
  );
  c.block(-w / 2, -L / 2, w / 2, L / 2, 0.9);
}
function wheel(B) {
  const R = 0.3,
    ring = (r0, r1, z0, z1) =>
      B.grid(
        (u, v) => {
          const a = -u * Math.PI * 2,
            r = r0 + (r1 - r0) * v;
          return [Math.cos(a) * r, Math.sin(a) * r, z0 + (z1 - z0) * v];
        },
        sides(r0),
        1,
        true,
        true,
      );
  ring(R, R, -0.1, 0.09);
  ring(R, R - 0.03, 0.09, 0.11);
  ring(R - 0.03, 0.19, 0.11, 0.11);
  B.paint("#c9ccce", 0, 0.25, 0.7);
  ring(0.19, 0.17, 0.11, 0.08);
  ring(0.17, 0.05, 0.085, 0.1);
  ring(0.05, 0, 0.1, 0.105);
  B.paint("#3a3d40", 0, 0.5);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566;
    B.push().move(Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0.096);
    B.cbox(0, -0.02, 0, 0.04, 0.04, 0.01, 0.015, 2);
    B.pop();
  }
}

export function acUnit(B, c) {
  B.paint("#eceae4", 0, 0.45);
  B.cbox(0, 0.05, 0.15, 0.74, 0.54, 0.28, 0.02, 2);
  plain(B, "#8f918e", 0.6);
  for (const x of [-0.26, 0.26]) B.cbox(x, 0, 0.15, 0.08, 0.05, 0.3, 0.006);
  B.push().move(-0.1, 0.32, 0.292);
  plain(B, "#55585a", 0.6);
  disc(B, 0.2, 0.001);
  plain(B, "#dcdad3", 0.5);
  for (const r of [0.07, 0.125, 0.18])
    B.grid(
      (u, v) => {
        const a = -u * Math.PI * 2,
          q = r + v * 0.012;
        return [Math.cos(a) * q, Math.sin(a) * q, 0.006];
      },
      sides(r),
      1,
      true,
      true,
    );
  B.cbox(0, -0.2, 0.004, 0.012, 0.4, 0.006);
  B.cbox(0, -0.006, 0.004, 0.4, 0.012, 0.006);
  B.pop();
  c.block(-0.37, 0, 0.37, 0.3, 0.58);
}
export function shrub(B, c, r) {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + c.k,
      q = i ? r * 0.5 : 0,
      s = r * (i ? 1.1 : 1.5);
    B.paint(["#8fa878", "#7f9c6b", "#9db185"][i % 3], S.leaf, 0.9, 0, 9);
    B.puff(Math.cos(a) * q, 0, Math.sin(a) * q, s, s * (i ? 0.85 : 1.05), s, 0.9, 0.8);
  }
}
export function tree(B, c, h) {
  plain(B, "#7b6146", 0.9);
  B.tube(
    [
      [0, 0, 0],
      [0.03, h * 0.3, 0.02],
      [-0.02, h * 0.55, 0],
    ],
    0.045,
  );
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      q = i ? h * 0.17 : 0,
      s = h * (0.34 + c.r() * 0.12);
    B.paint(["#97ae7e", "#8aa472", "#a5b98c"][i % 3], S.leaf, 0.9, 0, 9);
    B.puff(Math.cos(a) * q, h * (0.42 + (i % 3) * 0.13), Math.sin(a) * q, s, s * 0.86, s, 0.9, 0.8);
  }
}
