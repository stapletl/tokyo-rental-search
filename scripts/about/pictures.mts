// Draws the pictures of the About page from our own data: a dot for each home, one floor plan without its words, and for the
// diagram its map and what the search engine finds.
//   node scripts/about/pictures.mts
// Run it after `npm run generate`. The one that is left, photo.webp, is a picture of the 3D view of the same home, saved by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { createEngine, type Listing, type Region } from "../../src/domain/engine/index.ts";
import { createPlan, drawPlan, PLAN_DEFS, type RoomRecords } from "../../src/domain/plans/index.ts";
import { dots, found, GROUND, HOME } from "../../src/features/about/found.ts";
import { LOOK, type Look } from "../../src/features/map/look.ts";
import { inPreview } from "../../src/features/map/preview.ts";
import { railPaths, seaPath } from "../map/ground.mts";

/** The part of the map that is beside the plan and the photo. */
const [LEFT, TOP, WIDTH, HEIGHT] = [2440, 1980, 1080, 810];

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

const inks = ({ ink, halo }: Look) => `.e{stroke:${halo}}.d{stroke:${ink}}`;
const shown = (at: Listing) => {
  const [x, y] = inPreview(at);
  return x > LEFT && x < LEFT + WIDTH && y > TOP && y < TOP + HEIGHT;
};
save(
  "homes",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LEFT} ${TOP} ${WIDTH} ${HEIGHT}"><title>Homes</title><style>use{fill:none;stroke-linecap:round}.e{stroke-width:13}.d{stroke-width:9}${inks(LOOK.light)}@media(prefers-color-scheme:dark){${inks(LOOK.dark)}}</style><defs><path id="a" d="${dots(listings.filter(shown))}"/></defs><use href="#a" class="e"/><use href="#a" class="d"/></svg>`,
);

// ---- the diagram: the map with thin lines, and what the search engine finds for each request ----
const at = `x="${GROUND.left}" y="${GROUND.top}" width="${GROUND.width}" height="${GROUND.height}"`;
const colours = (look: Look) => `.l{fill:${look.land}}.s{fill:${look.water};stroke:${look.water}}`;
const rail = [...railPaths(GROUND)].map(([color, d]) => `<path stroke="${color}" d="${d}"/>`).join("");
save(
  "ground",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${GROUND.left} ${GROUND.top} ${GROUND.width} ${GROUND.height}"><title>Map</title><style>${colours(LOOK.light)}@media(prefers-color-scheme:dark){${colours(LOOK.dark)}}</style><rect class="l" ${at}/><path class="s" stroke-width="4" d="${seaPath(GROUND)}"/><g fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.4" opacity=".42">${rail}</g></svg>`,
);
const region: Region = read("region");
const engine = createEngine({ ...region, listings });
writeFileSync(new URL("src/features/about/pictures/found.json", root), `${JSON.stringify(found(engine, region, listings))}\n`);
