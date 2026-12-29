// The space a hinged door needs: the whole quarter circle that is drawn on the plan, up to the edge of the door.
// The solver (settle.js) and the check (check.js) both go by this, so that they can't disagree.

/** The chairs that are drawn with a piece, as [left, top, right, bottom]. They stick out beyond it: see `dining` and `desk` in fixtures.ts. */
export function chairsOf(kind, [x0, y0, x1, y1], back) {
  const w = x1 - x0;
  const h = y1 - y0;
  const seat = (x, y, half) => [x - half, y - half, x + half, y + half];
  if (kind === "dining")
    return [-0.1, (w > h ? h : w) + 0.1].flatMap((off) => [0.27, 0.73].map((part) => (w > h ? seat(x0 + w * part, y0 + off, 0.19) : seat(x0 + off, y0 + h * part, 0.19))));
  if (kind === "desk") return [seat((x0 + x1) / 2 - back[0] * (w / 2 + 0.12), (y0 + y1) / 2 - back[1] * (h / 2 + 0.12), 0.2)];
  return [];
}

/**
 * How far a box is from the path of a door, in metres. Below 0 the door hits it. `x` and `y` are where the hinge is, `dir` runs along
 * the closed door and `swing` along the open one.
 */
export function gapToSwing({ x, y, dir, swing, len }, [x0, y0, x1, y1]) {
  const along = (v) => [(x0 - x) * v[0] + (y0 - y) * v[1], (x1 - x) * v[0] + (y1 - y) * v[1]].sort((a, b) => a - b);
  const [a0, a1] = along(dir);
  const [b0, b1] = along(swing);
  if (b1 <= 0) return Number.POSITIVE_INFINITY; // On the other side of the wall.
  if (a1 <= 0) return Math.hypot(a1, Math.max(0, b0 - len)); // Beside the open door.
  return Math.hypot(Math.max(0, a0), Math.max(0, b0)) - len;
}
