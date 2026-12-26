import type { Listing } from "../engine/types.ts";

export type Side = "n" | "e" | "s" | "w";
/** A side of the home, or a corner between two. */
export type Direction = Side | "ne" | "se" | "sw" | "nw";
export type Rect = [x: number, y: number, width: number, height: number];
export type Vector = [x: number, y: number];
/** Left, top, right, bottom. */
export type Box = [x0: number, y0: number, x1: number, y1: number];

export type RoomKind = "e" | "h" | "r" | "t" | "l" | "k" | "w" | "b" | "o" | "u" | "c" | "s" | "z" | "g";
export type Room = [kind: RoomKind, ...rects: Rect[]];

export type HingedKind = "d" | "m";
export type OpeningKind = HingedKind | "s" | "f" | "o" | "w" | "x" | "G";
/** Hinged doors give the side they swing to and a width in metres; the others a length, in template units. */
export type Opening =
  [kind: HingedKind, x: number, y: number, dir: Side, swing: Side, width?: number] | [kind: Exclude<OpeningKind, HingedKind>, x: number, y: number, dir: Side, length: number];

export type PieceKind = "tub" | "basin" | "wm" | "fridge" | "wc" | "kit" | "bed" | "sofa" | "dining" | "car" | "table" | "desk";
/** A fixture or a piece of furniture, and the side it stands against. */
export type Piece = [kind: PieceKind, x: number, y: number, width: number, height: number, back?: Side];

export interface Template {
  /** Has a unit bath: bath, basin and toilet in one room. */
  ub?: number;
  rooms: Room[];
  open: string;
  fix: string;
  bal: Rect;
  tags?: [name: string, x: number, y: number][];
  park?: Rect;
  /** A corner cut off at an angle. */
  cut?: Rect;
}

/** One home in rooms.json: its template, its furniture in centimetres, and the doors hung differently from the template. */
export type RoomRecord = [template: string, pieces: string, doors: string];
export type RoomRecords = Record<string, RoomRecord>;

export interface Wall {
  vertical: boolean;
  /** Where it runs: x for a vertical wall, y for a level one. */
  pos: number;
  from: number;
  to: number;
  /** 1 between two rooms, 2 to the outside. */
  kind: 1 | 2;
}

export interface Walls {
  walls: Wall[];
  /** The index of the room at a point, or -1. */
  at: (x: number, y: number) => number;
  box: Box;
}

/** A template fitted to one home, in metres, the way the template is drawn. */
export interface Plan extends Walls {
  home: Listing;
  template: Template;
  scale: Vector;
  rooms: Room[];
  openings: Opening[];
  pieces: Piece[];
  balcony: Rect | null;
  parking: Rect | null;
  /** How the drawing is turned and mirrored: the image of the x axis, then of the y axis. */
  turn: [number, number, number, number];
  tall: boolean;
  /** Everything that is drawn, before it is turned. */
  extent: Box;
  /** Degrees clockwise from the top of the drawing. */
  north: number;
}

export interface FloorModel {
  rooms: { type: RoomKind; area: number; rects: Rect[]; name: string }[];
  open: { k: OpeningKind; x: number; z: number; dir: Vector; len: number; swing: Vector | null; full: boolean }[];
  fix: { k: PieceKind; r: Rect; back: Vector; flow: Vector }[];
  bal: Rect | null;
  park: { r: Rect; nose: Vector; roof: boolean } | null;
  cut: { c: Vector; p: Vector; q: Vector } | null;
  up?: Stairs;
  down?: Stairs;
  walls: Wall[];
  at: Walls["at"];
}
export interface Stairs {
  r: Rect;
  from: Vector;
  to: Vector;
}

/** The plan as plain geometry for the 3D view: metres, x to the right, z down the page, the middle of the home at 0, 0. */
export interface PlanModel {
  id: string;
  seed: number;
  house: boolean;
  wood: boolean;
  garden: boolean;
  aircon: boolean;
  floors: FloorModel[];
  north: Vector;
  studio: boolean;
}
