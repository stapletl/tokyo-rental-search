// Draws the pictures of the About page from our own data: a dot for each home, one floor plan without its words, how that plan
// is made, and for the diagram its map and what the search engine finds.
//   node scripts/about/pictures.mts
// Run it after `npm run generate`. model.mts makes the four of the same home in 3D. The one that is left, photo.webp, is a picture
// of its 3D view, saved by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { createEngine, type Listing, type Region } from "../../src/domain/engine/index.ts";
import { createPlan, drawPlan, modelOf, PLAN_DEFS, type Plan, type Rect, type RoomKind, type RoomRecords } from "../../src/domain/plans/index.ts";
import { dots, found, GROUND, HOME } from "../../src/features/about/found.ts";
import { spotOf } from "../../src/features/about/spot.ts";
import { washerOf } from "../../src/features/about/washer.ts";
import { LOOK, type Look } from "../../src/features/map/look.ts";
import { inPreview } from "../../src/features/map/preview.ts";
import { isIn, LENS, SHAPE } from "../../src/features/viewer3d/model/spots.ts";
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
/** A plan as a file of its own, without its words. */
const drawn = (plan: Plan, title: string) =>
  drawPlan(plan)
    .replace(/<g text-anchor="middle"[\s\S]*$/, "</svg>")
    .replace(/ role="img" aria-label="[^"]*"/, ' xmlns="http://www.w3.org/2000/svg"')
    .replace(/(<svg[^>]*>)/, `$1<title>${title}</title>${textures}`);
const plan = createPlan(home, rooms[HOME]);
const finished = drawn(plan, "Floor plan");
save("plan", finished);

// ---- how that plan is made: its first two steps in the same place and size ----
const NEAR = 'viewBox="20 4 280 210"';
const [INK, THIN] = ["#2b2f34", "#6b6860"];
const n2 = (v: number) => +v.toFixed(2);

// First the template at its own size, with a little space between its rectangles, and around it the outline of the finished home.
const FLAT: Partial<Record<RoomKind, string>> = { r: "#efd9b6", l: "#f7ebd6", h: "#f7ebd6", e: "#c9c5bd", c: "#e4dccf", s: "#e4dccf" };
const matrix = finished.match(/matrix\(([^)]*)\)/)?.[1] ?? "";
const [kx, ky] = plan.scale;
const [left, top, right, bottom] = plan.box;
const middle = [((right - left) * (1 - 1 / kx)) / 2, ((bottom - top) * (1 - 1 / ky)) / 2];
const GAP = 0.05;
const rectangles = plan.template.rooms.flatMap(([kind, ...rects]) =>
  rects.map(
    ([x, y, w, h]) =>
      `<rect x="${n2(x + middle[0] + GAP)}" y="${n2(y + middle[1] + GAP)}" width="${n2(w - 2 * GAP)}" height="${n2(h - 2 * GAP)}" fill="${FLAT[kind] ?? "#d5e8ee"}"/>`,
  ),
);
const outline = plan.walls
  .filter(({ kind }) => kind === 2)
  .map(({ vertical, pos, from, to }) => (vertical ? `M${n2(pos)} ${n2(from)}V${n2(to)}` : `M${n2(from)} ${n2(pos)}H${n2(to)}`));
save(
  "rooms",
  `<svg xmlns="http://www.w3.org/2000/svg" ${NEAR}><title>Template</title><g transform="matrix(${matrix})" stroke="${INK}" stroke-width=".05">${rectangles.join("")}<path d="${outline.join("")}" fill="none" stroke-dasharray=".16 .12"/></g></svg>`,
);

save("walls", drawn({ ...plan, pieces: [] }, "Walls and doors").replace(/viewBox="[^"]*"/, NEAR));

// Then the washroom from close by, with the washing machine where the solver put it, and in dashes where the stretched template had it.
const washer = washerOf(plan);
if (!washer) throw new Error(`The washing machine of ${HOME} stays where the template has it. Find another piece that moves, and change the words too.`);
const { was, now } = washer;
const [zoom, , , , atX, atY] = matrix.split(" ").map(Number);
const CLOSE = { x: 7.02, y: 1.2, width: 4 };
const [width, height] = [CLOSE.width * zoom, CLOSE.width * 0.75 * zoom];
const x = was[0] + was[2] / 2;
const [tail, tip] = [was[1] + was[3] - 0.09, now[1] + now[3] + 0.07];
const ghost = `<rect x="${n2(was[0])}" y="${n2(was[1])}" width="${n2(was[2])}" height="${n2(was[3])}" rx=".05" fill="#fff" fill-opacity=".45" stroke="${THIN}" stroke-width=".03" stroke-dasharray=".07 .05"/>`;
const arrow = `<path d="M${n2(x)} ${n2(tip)}l.11 .16h-.075V${n2(tail)}h-.07V${n2(tip + 0.16)}h-.075z" fill="${INK}"/>`;
const furniture = `<g stroke="${THIN}" stroke-width=".03">`;
if (!finished.includes(furniture)) throw new Error("drawPlan has changed: the furniture is not where it was");
save(
  "moved",
  finished
    .replace("Floor plan", "Washroom")
    .replace(/viewBox="[^"]*"/, `viewBox="${[atX + CLOSE.x * zoom - width / 2, atY + CLOSE.y * zoom - height / 2, width, height].map(n2).join(" ")}"`)
    .replace(furniture, ghost + furniture)
    .replace(/<\/g>\s*<\/svg>$/, `${arrow}</g></svg>`),
);

// Last the living room, with a dot for each point where the search for its photo has stood: the larger, the better the best view from there.
// The camera stands on the best one, and what it sees is lighter.
if (plan.turn.join() !== "1,0,0,1") throw new Error(`${HOME} is turned in its 3D model, so the dots have to be turned back.`);
const { points, spot, level, room } = spotOf(plan);
const living = modelOf(plan).floors[level].rooms[room].rects;
const inPlan = plan.rooms.find(([kind]) => kind === "l")?.slice(1) as Rect[];
// The plan is measured from its corner, the model from the middle of the home.
const start = (rects: Rect[], side: 0 | 1) => Math.min(...rects.map((rect) => rect[side]));
const from = [0, 1].map((side) => start(inPlan, side as 0 | 1) - start(living, side as 0 | 1));
const place = (x: number, z: number) => [n2(x + from[0]), n2(z + from[1])];
const [eyeX, , eyeZ] = spot.from;
const ahead = Math.atan2(spot.at[0] - eyeX, spot.at[2] - eyeZ);
const half = Math.atan(Math.tan((LENS * Math.PI) / 360) * SHAPE);
const RAYS = 60;
const seen = Array.from({ length: RAYS + 1 }, (_, i) => {
  const angle = ahead + half * ((2 * i) / RAYS - 1);
  let far = 0;
  while (isIn(living, eyeX + Math.sin(angle) * far, eyeZ + Math.cos(angle) * far)) far += 0.005;
  return place(eyeX + Math.sin(angle) * far, eyeZ + Math.cos(angle) * far).join(" ");
});
const [camera, worst, best] = [place(eyeX, eyeZ), Math.min(...points.map(({ score }) => score)), Math.max(...points.map(({ score }) => score))];
const tried = points.map(({ x, z, score }) => {
  const [cx, cy] = place(x, z);
  return `<circle cx="${cx}" cy="${cy}" r="${n2(0.025 + 0.055 * ((score - worst) / (best - worst)) ** 2)}"/>`;
});
const view = `<path d="M${camera.join(" ")}L${seen.join("L")}z" fill="#fff" fill-opacity=".6"/><path d="M${seen[0]}L${camera.join(" ")}L${seen[RAYS]}" fill="none" stroke="${INK}" stroke-width=".035"/>`;
const others = `<mask id="others"><path fill="#fff" d="M-9-9h40v40h-40z"/>${inPlan.map(([x, y, w, h]) => `<path d="M${n2(x - 0.1)} ${n2(y - 0.1)}h${n2(w + 0.2)}v${n2(h + 0.2)}h${n2(-w - 0.2)}z"/>`).join("")}</mask><path mask="url(#others)" fill="#f3efe8" fill-opacity=".6" d="M-9-9h40v40h-40z"/>`;
const [side, middleX, middleY] = [8 * zoom, inPlan[0][0] + inPlan[0][2] / 2, inPlan[0][1] + inPlan[0][3] / 2];
save(
  "spots",
  finished
    .replace("Floor plan", "Living room")
    .replace(/viewBox="[^"]*"/, `viewBox="${[atX + middleX * zoom - side / 2, atY + middleY * zoom - side * 0.375, side, side * 0.75].map(n2).join(" ")}"`)
    .replace(furniture, view + furniture)
    .replace(
      /<\/g>\s*<\/svg>$/,
      `${others}<g fill="${INK}">${tried.join("")}</g><circle cx="${camera[0]}" cy="${camera[1]}" r=".17" fill="${INK}" stroke="#fff" stroke-width=".08"/></g></svg>`,
    ),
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
