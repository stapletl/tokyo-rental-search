// Takes the four pictures on the About page that show how the plan of a home becomes its 3D model, with the site's own model and
// renderer (draw3d.ts, which runs in a browser): the bare house, then one room as triangles, as it is in the 3D view, and in its photo.
//   node scripts/about/model.mts      Needs a graphics card
// Run it after `npm run generate`, or a change to how the 3D view looks or where photos are taken from.
import { HOME } from "../../src/features/about/found.ts";
import { savePictures } from "../inBrowser.mts";

await savePictures(HOME, "/scripts/about/draw3d.ts", "src/features/about/pictures");
