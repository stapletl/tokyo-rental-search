// Draws public/map/preview.svg: the still picture that stands in for the map on a phone until it is opened.
// Run it after changing base.json: node scripts/map/preview.mts
import { writeFileSync } from "node:fs";
import { LOOK } from "../../src/features/map/look.ts";
import { PREVIEW } from "../../src/features/map/preview.ts";
import { railPaths, seaPath } from "./ground.mts";

const rail = [...railPaths()].map(([color, d]) => `<path stroke="${color}" d="${d}"/>`).join("");
const style = (look: (typeof LOOK)["light"]) => `.l{fill:${look.land}}.s{fill:${look.water};stroke:${look.water}}`;
const [w, h] = [PREVIEW.width / PREVIEW.unit, PREVIEW.height / PREVIEW.unit];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><style>${style(LOOK.light)}@media(prefers-color-scheme:dark){${style(LOOK.dark)}}</style><path class="l" d="M0 0h${w}v${h}H0z"/><path class="s" stroke-width="4" d="${seaPath()}"/><g fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="8" opacity=".5">${rail}</g></svg>\n`;
writeFileSync(new URL("../../public/map/preview.svg", import.meta.url), svg);
console.log(`preview.svg: ${Math.round(svg.length / 1024)} KB`);
