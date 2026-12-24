// Draws two pictures of the About page from our own data: a dot for each home, and one floor plan without its words.
//   node scripts/about/pictures.mts
// Run it after `npm run generate`. The third, photo.webp, is a picture of the 3D view of the same home, saved by hand.
import { readFileSync, writeFileSync } from "node:fs";
import type { Listing } from "../../src/domain/engine/index.ts";
import { createPlan, drawPlan, PLAN_DEFS, type RoomRecords } from "../../src/domain/plans/index.ts";
import { inPreview } from "../../src/features/map/preview.ts";

const HOME = "TR-1722";
/** The part of public/map/preview.svg that the page shows. */
const [LEFT, TOP, WIDTH, HEIGHT] = [2250, 1920, 1650, 1100];

const root = new URL("../../", import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(new URL(`data/${file}.json`, root), "utf8"));
const save = (file: string, svg: string) => writeFileSync(new URL(`src/features/about/pictures/${file}.svg`, root), `${svg}\n`);
const listings: Listing[] = read("listings");
const rooms: RoomRecords = read("rooms");

const home = listings.find(({ id }) => id === HOME);
if (!home) throw new Error(`No home ${HOME}. Pick another, and save its photo too.`);
const textures = PLAN_DEFS.match(/<defs>[\s\S]*<\/defs>/)?.[0].replaceAll("\n", "");
save(
  "plan",
  drawPlan(createPlan(home, rooms[HOME]))
    .replace(/<g text-anchor="middle"[\s\S]*$/, "</svg>")
    .replace(/ role="img" aria-label="[^"]*"/, ' xmlns="http://www.w3.org/2000/svg"')
    .replace(/(<svg[^>]*>)/, `$1<title>Floor plan</title>${textures}`),
);

const places = listings
  .map(inPreview)
  .filter(([x, y]) => x > LEFT && x < LEFT + WIDTH && y > TOP && y < TOP + HEIGHT)
  .sort(([ax, ay], [bx, by]) => ay - by || ax - bx);
// One path with a step to each home, which takes far less room than a circle each.
let path = "";
let [atX, atY] = [0, 0];
for (const [x, y] of places) {
  path += `m${x - atX} ${y - atY}h0`;
  [atX, atY] = [x, y];
}
save(
  "homes",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LEFT} ${TOP} ${WIDTH} ${HEIGHT}"><title>Homes</title><style>use{fill:none;stroke-linecap:round}.e{stroke:#5b4300;stroke-width:21}.d{stroke:#ffc52e;stroke-width:15}</style><defs><path id="a" d="${path.replaceAll(" -", "-")}"/></defs><use href="#a" class="e"/><use href="#a" class="d"/></svg>`,
);
