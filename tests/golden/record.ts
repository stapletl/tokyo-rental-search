// Records what the original artifact code does: node tests/golden/record.ts <folder holding engine.js, plans.js, house.js and the data>
// The recordings in this folder came from the tag `artifact-final`. Record again only when a change in results is intended.
// Since then, 258 drawings in plans.json were recorded from src/: where north points down, the compass moved up by 4. Recording from the artifact would undo that.
// So were two digests in engine.json, when the search tool's description and the note on the data came to say "example" homes.
// So was engine.json again, when "fibre internet" became "fiber internet" in the data. With the old spelling put back, every answer was the same.
// So were three entries in engine.json, when "any" pet and the wish for a view were added: the digest of the tools and two error messages that list the wishes.
// So were the digest of the tools and the message that lists the filters, when train lines, a lowest floor, a largest size, air conditioning and the
// newest listings were added. The tests take the new details out of the homes first, and every answer was the same.
// So were 680 homes in plans.json and 71 in houses.json, when 13 floor plans got a wider toilet room. The other homes came out the same.
// So were 309 homes in plans.json and 29 in houses.json, when no door was allowed to hit the furniture any more. The other homes came out the same.
// So was all of houses.json, when round shapes got as many sides as their size needs (`sides` in mesh.js) and the teapot, cups, bowls and taps a better
// form. In all 1,500 homes the rest stayed as it was but for the edge of the bath water: the walls, the blocks that shade and where each piece stands.
// They were recorded once more when faults in single pieces were put right: the car's window posts and lights, the sun in some pictures, the fan of the
// outdoor unit, the small fridge, the office chair, the futon, the shoes, the scroll, the paper rolls, the throw on the sofa, and the rings on plates and
// cooktops, which had been drawn as solid discs. In all 1,500 homes the walls, the blocks that shade and the outer size stayed the same.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { captureEngine, captureHouses, capturePlans } from "./capture.ts";

const from = resolve(process.argv[2] ?? "web");
const load = (file: string) => import(pathToFileURL(`${from}/${file}`).href);
const read = (file: string) => JSON.parse(readFileSync(`${from}/${file}`, "utf8"));
const save = (name: string, value: unknown) => writeFileSync(new URL(`./${name}.json`, import.meta.url), `${JSON.stringify(value, null, 1)}\n`);

const listings = read("listings.json"),
  rooms = read("rooms.json");
const { createEngine, TOOLS } = await load("engine.js");
const plans = await load("plans.js");
save("engine", captureEngine(createEngine, TOOLS, { ...read("region.json"), listings }));
save("plans", capturePlans(plans, listings, rooms));
save("houses", captureHouses(plans, await load("house.js"), listings, rooms));
