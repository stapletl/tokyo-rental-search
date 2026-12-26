import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import type { Engine, Region } from "./index.ts";

let engine: Engine;
let region: Region;
beforeAll(async () => {
  ({ engine, region } = await loadCatalogue());
});
const lines = (value: string) => engine.match({ lines: [value] }).args.lines;
const theirs = (operator: string) => engine.lines.find(([name]) => name === operator)?.[1] ?? expect.fail(`no lines of ${operator}`);

describe("a train line", () => {
  it("is itself by its full name, in English and Japanese, so that a link keeps its lines", () => {
    for (const [name, jp] of Object.entries(region.jp.lines)) {
      expect(lines(name), name).toEqual([name]);
      expect(lines(jp), jp).toEqual([name]);
    }
  });

  it.each<[string, string[]]>([
    ["Chuo Line", ["Chuo Rapid", "Chuo-Sobu"]],
    ["JR中央線", ["Chuo Rapid", "Chuo-Sobu"]],
    ["総武線", ["Sobu Rapid", "Chuo-Sobu"]],
    ["Toyoko line", ["Tokyu Toyoko"]],
    ["東横線沿線", ["Tokyu Toyoko"]],
    ["tokyu den-en-toshi", ["Den-en-toshi"]],
    ["Tokyo Metro Ginza Line", ["Ginza"]],
    ["丸の内線", ["Marunouchi"]],
    ["Shinjuku Line", ["Shinjuku"]],
    ["Yokohama Line", ["JR Yokohama"]],
    ["ブルーライン", ["Yokohama Blue"]],
    ["Saitama Railway Line", ["Saitama Railway"]],
  ])("%s is %j", (value, right) => {
    expect(lines(value)).toEqual(right);
  });

  it("can be any of one company's", () => {
    expect(lines("Tokyu lines")).toEqual(theirs("Tokyu"));
    expect(lines("東急線")).toEqual(theirs("Tokyu"));
    expect(lines("Tokyo Metro")).toEqual(theirs("Tokyo Metro"));
    expect(lines("JR線")).toEqual(expect.arrayContaining(theirs("JR")));
  });

  it("that doesn't exist gets the names of all", () => {
    for (const value of ["Piccadilly Line", "御堂筋線", "line", "線"]) expect(() => lines(value), value).toThrow(/Unknown train line .*Yamanote/);
  });

  it("is on the menu once, if homes are on it", () => {
    const all = engine.lines.flatMap(([, names]) => names);
    expect(new Set(all).size).toBe(all.length);
    for (const name of all) expect(engine.match({ lines: [name] }).passed, name).toBeGreaterThan(0);
    const left = Object.keys(region.jp.lines).filter((name) => !all.includes(name));
    for (const name of left) expect(engine.match({ lines: [name] }).passed, name).toBe(0);
  });
});
