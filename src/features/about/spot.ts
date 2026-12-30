// How the photo of the living room in the home on the About page gets its spot. The page only has the pictures and the words:
// scripts/about draws them, and a test checks the number.
import { modelOf, type Plan, roomsOf } from "../../domain/plans/index.ts";
import { buildHome } from "../viewer3d/model/index.ts";
import { type Spot, spotFinder } from "../viewer3d/model/spots.ts";

interface Tried {
  /** The best score at each point where the search has stood, in metres from the middle of the home. */
  points: { x: number; z: number; score: number }[];
  /** How many views got a score. */
  views: number;
  spot: Spot;
  level: number;
  room: number;
}

export function spotOf(plan: Plan): Tried {
  const model = modelOf(plan);
  const [{ level, room }] = roomsOf(model);
  const best = new Map<string, Tried["points"][number]>();
  let views = 0;
  const search = spotFinder(buildHome(model), model, (x, z, score, more) => {
    views += more;
    const name = `${x.toFixed(2)} ${z.toFixed(2)}`;
    if (score > (best.get(name)?.score ?? -Infinity)) best.set(name, { x, z, score });
  })(level, room);
  for (;;) {
    const { done, value } = search.next();
    if (done) return { points: [...best.values()], views, spot: value, level, room };
  }
}
