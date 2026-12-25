// The doll-house model of a home as plain geometry: no WebGL here, so it also runs in Node.
// The builders behind it are plain JavaScript on purpose: they are lists of measurements, and tests/golden checks every vertex.
import type { PlanModel, Vector } from "../../../domain/plans/types.ts";
import { STOREY as storey, buildHome as untyped, WALL as wall } from "./house.js";

/** Height of the walls, and from one floor to the next, in metres. */
export const WALL: number = wall;
export const STOREY: number = storey;

export interface HomeModel {
  id: string;
  north: Vector;
  house: boolean;
  style: string;
  // biome-ignore lint/suspicious/noExplicitAny: only the renderer looks inside a floor
  floors: any[];
}

export type Part = "furniture" | "balcony" | "outdoor things";
export const buildHome: (plan: PlanModel, onPart?: (part: Part, level: number, from: number) => void) => HomeModel = untyped;
