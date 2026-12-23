// A small writer for the Mapbox Vector Tile format, which is what MapLibre reads.
import type { Line } from "./geometry.ts";

export interface Feature {
  lines: Line[];
  /** A filled shape, not a line. */
  area?: boolean;
  /** Its width in metres, for rivers. */
  w?: number;
}
export type Layers = Record<string, Feature[]>;

/** Bytes that grow as they are written, in the Protocol Buffers format. */
class Bytes {
  private bytes: Uint8Array<ArrayBuffer>;
  length = 0;
  constructor(room: number) {
    this.bytes = new Uint8Array(room);
  }
  private need(more: number) {
    if (this.length + more <= this.bytes.length) return;
    const bigger = new Uint8Array(Math.max(this.bytes.length * 2, this.length + more));
    bigger.set(this.written());
    this.bytes = bigger;
  }
  written() {
    return this.bytes.subarray(0, this.length);
  }
  number(value: number) {
    this.need(5);
    let v = value;
    while (v > 127) {
      this.bytes[this.length++] = (v & 127) | 128;
      v >>>= 7;
    }
    this.bytes[this.length++] = v;
  }
  numberField(field: number, value: number) {
    this.number(field << 3);
    this.number(value);
  }
  field(field: number, part: Bytes | Uint8Array) {
    const bytes = part instanceof Bytes ? part.written() : part;
    this.number((field << 3) | 2);
    this.number(bytes.length);
    this.need(bytes.length);
    this.bytes.set(bytes, this.length);
    this.length += bytes.length;
  }
}
const text = new TextEncoder();
const zigzag = (v: number) => (v << 1) ^ (v >> 31);
const MOVE = 9; // "move to", once
const LINE = 2; // "line to", with the number of points above it
const CLOSE = 15;

function geometry({ lines, area }: Feature, x: number, y: number) {
  const out = new Bytes(16384);
  let [atX, atY] = [0, 0];
  for (const line of lines) {
    const points = line.length / 2;
    if (points < (area ? 3 : 2)) continue;
    for (let i = 0; i < line.length; i += 2) {
      const [toX, toY] = [line[i] - x, line[i + 1] - y];
      if (i === 0) out.number(MOVE);
      else if (i === 2) out.number(((points - 1) << 3) | LINE);
      out.number(zigzag(toX - atX));
      out.number(zigzag(toY - atY));
      [atX, atY] = [toX, toY];
    }
    if (area) out.number(CLOSE);
  }
  return out;
}

/** One tile. (x, y) is its corner and `size` its side, all in world units. */
export function vectorTile(layers: Layers, x: number, y: number, size: number): ArrayBuffer {
  const out = new Bytes(65536);
  for (const [name, features] of Object.entries(layers)) {
    if (!features.length) continue;
    const layer = new Bytes(32768);
    const widths = [...new Set(features.map((f) => f.w).filter((w) => w !== undefined && w > 0))] as number[];
    layer.numberField(15, 2); // version
    layer.field(1, text.encode(name));
    for (const f of features) {
      const shape = geometry(f, x, y);
      if (!shape.length) continue;
      const feature = new Bytes(shape.length + 32);
      if (f.w) {
        const tags = new Bytes(8);
        tags.number(0);
        tags.number(widths.indexOf(f.w));
        feature.field(2, tags);
      }
      feature.numberField(3, f.area ? 3 : 2);
      feature.field(4, shape);
      layer.field(2, feature);
    }
    if (widths.length) {
      layer.field(3, text.encode("w"));
      for (const w of widths) {
        const value = new Bytes(8);
        value.numberField(5, w);
        layer.field(4, value);
      }
    }
    layer.numberField(5, size); // the tile's extent
    out.field(3, layer);
  }
  return out.written().slice().buffer;
}
