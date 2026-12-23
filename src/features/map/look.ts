/** The map's colours in the light and the dark theme. */
export const LOOK = {
  light: {
    water: "#bfd9e7",
    land: "#f4f2ed",
    /** Smaller main roads, seen from far away. */
    far: "#e0d9ca",
    // Streets, from footpaths (p) to motorways (m).
    p: "#e6e2d6",
    d: "#ffffff",
    c: "#ffffff",
    b: "#ffffff",
    a: "#ffe6ba",
    m: "#f5cd94",
    casing: "#dbd5c8",
    border: "#ddd7ca",
    ink: "#14181d",
    soft: "#666c75",
    halo: "#ffffff",
    dot: "#ffffff",
    travel: "#5b3fb0",
    price: "#0b7a5c",
  },
  dark: {
    water: "#0d1a25",
    land: "#1c2126",
    far: "#39424c",
    p: "#252b31",
    d: "#2d343b",
    c: "#323a42",
    b: "#3c4650",
    a: "#544a33",
    m: "#6b5732",
    casing: "#14181c",
    border: "#333b44",
    ink: "#f1f3f5",
    soft: "#a0a8b2",
    halo: "#13171b",
    dot: "#13171b",
    travel: "#a48cf0",
    price: "#4fcfa4",
  },
};
export type Look = (typeof LOOK)["light"];

const DARK = "(prefers-color-scheme: dark)";
export const lookNow = (): Look => LOOK[matchMedia(DARK).matches ? "dark" : "light"];
export function onLookChange(changed: () => void) {
  matchMedia(DARK).addEventListener("change", changed);
}

const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
/** `share` of one colour over another. */
export const blend = (top: string, under: string, share: number) =>
  `rgb(${rgb(top)
    .map((v, i) => Math.round(v * share + rgb(under)[i] * (1 - share)))
    .join(",")})`;
