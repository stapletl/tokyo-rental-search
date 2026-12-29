// The part of photos.mts that runs in a browser, for its graphics card.
import { createPlan, modelOf } from "~/domain/plans/index.ts";
import type { PhotoName } from "~/features/staff/scenes.ts";
import { buildHome } from "~/features/viewer3d/model/index.ts";
import { picture } from "../about/draw3d.ts";
import type { Draw } from "../inBrowser.mts";

const SIZE = [720, 480];
/** Where someone with a camera stands and what they point it at, in metres from the middle of the home: across, up, and down the plan. */
const PHOTOS = {
  kitchen: { from: [-0.15, 1.65, 0.6], at: [1.72, 0.85, -2] },
  bedroom: { from: [-0.55, 1.65, 0.35], at: [-1.8, 0.6, -2.4] },
  bath: { from: [-1.1, 1.6, 1.5], at: [-2.2, 0.6, 2.7] },
} satisfies Record<PhotoName, Record<"from" | "at", [number, number, number]>>;

export const draw: Draw = (home, record) =>
  Object.fromEntries(
    Object.entries(PHOTOS).map(([name, { from, at }]) => [
      name,
      picture(
        buildHome(modelOf(createPlan(home, record))),
        (stage) => {
          stage.pose("s", 180, SIZE[0] / SIZE[1]);
          stage.mode = "full";
          Object.assign(stage.cam, { fov: 66, near: 0.05 });
          stage.cam.updateProjectionMatrix();
          stage.target.set(...at);
          stage.cam.position.set(...from);
          stage.cam.lookAt(stage.target);
          stage.cam.updateMatrixWorld();
          stage.light();
          stage.walls(true);
          stage.stale();
        },
        SIZE,
      ),
    ]),
  );
