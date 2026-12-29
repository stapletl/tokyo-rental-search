// The part of model.mts that runs in a browser, for its graphics card.
import * as T from "three";
import type { Listing } from "~/domain/engine/index.ts";
import { createPlan, modelOf, type RoomRecord } from "~/domain/plans/index.ts";
import { spotOf } from "~/features/about/spot.ts";
import { buildHome, type Part } from "~/features/viewer3d/model/index.ts";
import { LENS } from "~/features/viewer3d/model/spots.ts";
import { Stage } from "~/features/viewer3d/stage.js";

const SIZE = [800, 600];
const ASPECT = SIZE[0] / SIZE[1];
/** How many pictures are averaged into one, for soft shadows and smooth edges. */
const SAMPLES = 96;
/** From the south, as the plan is drawn: the balcony is at the bottom of both. */
const SOUTH = 180;
/** Where the camera stands for the living room: what it looks at in metres from the middle of the home, then its direction, height and distance. */
const LIVING_ROOM = { at: [0.3, 0.4, 2.6], from: 205, up: 0.62, away: 11 } as const;
/** Plaster, in the linear light that the model's colours are in. */
const PLASTER = [0.8, 0.77, 0.72];
/** The kind of surface that marks the dark top of a wall, which stays dark (`S.cap` in mesh.js). */
const CAP = 19;

/** The pictures by name, as WebP in base64. */
export function draw(home: Listing, record: RoomRecord): Record<"bare" | "mesh" | "living" | "inside", string> {
  const starts = {} as Record<Part, number>;
  const build = () => buildHome(modelOf(createPlan(home, record)), (part, _, from) => (starts[part] = from));
  const inPlaster = (model: ReturnType<typeof build>) => {
    const { count, mat, col } = model.floors[0].solid;
    for (let i = 0; i < count; i++) {
      if (mat[i * 4] === CAP) continue;
      col.set(PLASTER, i * 3);
      mat.set([0, 0.9, 0, 0], i * 4);
    }
    return model;
  };

  const { level, spot } = spotOf(createPlan(home, record));
  const bare = inPlaster(build());
  const [floor] = bare.floors;
  const { idx } = floor.solid;
  floor.solid.idx = new Uint32Array([...idx.slice(0, starts.furniture), ...idx.slice(starts.balcony, starts["outdoor things"])]);
  floor.blocks = floor.blocks.filter(([, , , , , wall]: number[]) => wall); // What furniture shades goes with it.

  return {
    bare: picture(bare, (stage) => stage.pose("s", SOUTH, ASPECT)),
    mesh: picture(inPlaster(build()), (stage) => {
      lookInside(stage);
      addLines(stage, starts.furniture);
    }),
    living: picture(build(), lookInside),
    inside: picture(build(), (stage) => stage.enter(level, spot, LENS, ASPECT)),
  };
}

function lookInside(stage: Stage) {
  const { at, from, up, away } = LIVING_ROOM;
  stage.pose("s", SOUTH, ASPECT);
  const way = stage.way(from);
  stage.target.set(...at);
  stage.cam.position
    .set(Math.sin(way) * Math.cos(up), Math.sin(up), Math.cos(way) * Math.cos(up))
    .multiplyScalar(away)
    .add(stage.target);
  stage.cam.lookAt(stage.target);
  stage.cam.updateMatrixWorld();
  stage.light();
  stage.walls(true);
  stage.stale();
}

/** The sides of all triangles from one on, except of what hangs on a wall: the walls in front are cut off, and lines would stay in the air. */
function addLines(stage: Stage, from: number) {
  const { group, meshes, f } = stage.floors[0];
  const { idx, pos, wal } = f.solid;
  const at = (i: number): number[] => [...pos.slice(i * 3, i * 3 + 3)];
  const lines = new Map<string, number[]>();
  for (let i = from; i < idx.length; i += 3) {
    const corners = [idx[i], idx[i + 1], idx[i + 2]];
    if (wal[corners[0] * 2]) continue;
    corners.forEach((a, n) => {
      const ends = [at(a), at(corners[(n + 1) % 3])];
      const name = ends
        .map((end) => end.map((v) => v.toFixed(4)).join())
        .sort()
        .join(" ");
      lines.set(name, ends.flat());
    });
  }
  const geometry = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute([...lines.values()].flat(), 3));
  const drawn = new T.LineSegments(geometry, new T.LineBasicMaterial({ color: "#14181d", transparent: true, opacity: 0.45, toneMapped: false }));
  drawn.frustumCulled = false;
  // Behind the lines by a hair, or it would cover half of each.
  Object.assign(meshes[0].material, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  group.add(drawn);
}

/** One picture as WebP in base64. What shows no part of the home is paper, as behind the photos of the site. */
export function picture(model: ReturnType<typeof buildHome>, pose: (stage: Stage) => void, [WIDTH, HEIGHT] = SIZE): string {
  const stage = new Stage(document.createElement("canvas"));
  stage.load(model);
  stage.resize(WIDTH, HEIGHT, 1);
  pose(stage);
  for (let i = 0; i < SAMPLES; i++) stage.refine(WIDTH, HEIGHT, SAMPLES);
  stage.present();

  // As `paint` in view3d.js does it
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  const paper = context.createRadialGradient(WIDTH / 2, HEIGHT * 0.46, 0, WIDTH / 2, HEIGHT * 0.46, WIDTH * 0.72);
  paper.addColorStop(0, "#fbf8f3");
  paper.addColorStop(0.6, "#efe9df");
  paper.addColorStop(1, "#e2dacd");
  context.fillStyle = paper;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.drawImage(stage.r.domElement, 0, 0);
  stage.r.dispose();
  return canvas.toDataURL("image/webp", 0.82).split(",")[1];
}
