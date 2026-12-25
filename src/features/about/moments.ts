// The search in the diagram, moment by moment. What a moment shows follows from it alone, so each can be opened by itself.
import type { REQUESTS } from "./found.ts";

export type Request = keyof typeof REQUESTS;
/** Typed on this site, or in an AI app that uses the MCP server. */
export type View = "site" | "apps";
export type Name = "type" | "limits" | "ai" | "check" | "again" | "filled" | "recheck" | "homes" | "end";

export interface Moment {
  name: Name;
  /** Where on the line, from 0 to 4. */
  stop: number;
  /** How long it stays, in milliseconds, with the way there. The line takes 240 to a stop and 400 back to one: see trace.css. */
  ms: number;
  /** How many steps of filters have taken homes out so far. */
  out: number;
}
export interface Scene {
  request: Request;
  view: View;
  /** Without the check, the forgotten filter stays out. */
  checked: boolean;
}

const at = (name: Name, stop: number, ms: number, out = 0): Moment => ({ name, stop, ms, out });
export const LAST_STOP = 4;

export function momentsOf({ request, view, checked }: Scene): Moment[] {
  const homes = [at("homes", LAST_STOP, 240), at("homes", LAST_STOP, 900, 1), at("homes", LAST_STOP, 900, 2)];
  const end = at("end", LAST_STOP, 0, 3);
  // The homes go back to the app, so that is where it ends.
  if (view === "apps") return [at("type", 0, 1200), at("ai", 2, 1600), ...homes, at("homes", LAST_STOP, 900, 3), { ...end, stop: 2, ms: 560 }];
  const asked = [at("type", 0, 900), at("limits", 1, 640), at("ai", 2, 1400)];
  if (!checked) return [...asked, ...homes, { ...end, out: 2 }];
  /** The AI is asked again, fills the empty place, and that is on its way to the check until it gets there. */
  const slip = [at("again", 2, 1400), at("filled", 3, 240), at("recheck", 3, 600)];
  return [...asked, ...(request === "cat" ? [at("check", 3, 2400), ...slip] : [at("check", 3, 1100)]), ...homes, end];
}
