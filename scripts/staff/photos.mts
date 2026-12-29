// Takes the photos that Listings sends along in the chat about a new home on the staff page, in the 3D model of that home (draw3d.ts, which
// runs in a browser). There are no real photos, as none of the homes are real.
//   node scripts/staff/photos.mts      Needs a graphics card
// Run it after `npm run generate`, or a change to how the 3D view looks.
import { NEW_HOME } from "../../src/features/staff/asks.ts";
import { savePictures } from "../inBrowser.mts";

await savePictures(NEW_HOME, "/scripts/staff/draw3d.ts", "src/features/staff/photos");
