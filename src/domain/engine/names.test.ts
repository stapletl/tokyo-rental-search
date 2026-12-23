import { expect, it } from "vitest";
import listings from "../../../data/listings.json" with { type: "json" };
import region from "../../../data/region.json" with { type: "json" };
import { createEngine, type Dataset, isJapanese } from "./index.ts";

const engine = createEngine({ ...region, listings } as unknown as Dataset);
const areas = (value: string) => engine.match({ areas: [value] }).args.areas;

it.each([
  ["渋谷", "Shibuya"],
  ["渋谷駅", "Shibuya"],
  ["霞ケ関", "Kasumigaseki"],
  ["霞が関", "Kasumigaseki"],
  ["羽田空港第3ターミナル", "Haneda Airport Terminal 3"],
  ["浅草", "Asakusa"],
  ["浅草（つくばエクスプレス）", "Asakusa (Tsukuba Express)"],
  ["入谷", "Iriya"],
])("reads the station %s", (written, name) => expect(engine.station(written)).toBe(name));

it.each([
  ["世田谷区", ["Setagaya"]],
  ["世田谷", ["Setagaya"]],
  ["東京都世田谷区", ["Setagaya"]],
  ["中央区", ["Chuo"]],
  ["港", ["Minato"]],
  ["港北区", ["Yokohama Kohoku"]],
  ["横浜市港北区", ["Yokohama Kohoku"]],
  ["横浜市", ["Yokohama"]],
  ["横浜", ["Yokohama"]],
  ["東京", ["Tokyo 23 wards"]],
  ["神奈川県", ["Yokohama", "Kawasaki"]],
  ["埼玉", ["Saitama"]],
])("reads the area %s", (written, names) => expect(areas(written)).toEqual(names));

it("reads a city as its wards, not as the whole prefecture", () => {
  expect(areas("千葉市")).toContain("Chiba Mihama");
  expect(areas("千葉市")).not.toContain("Funabashi");
  expect(areas("さいたま市")?.every((name) => name.startsWith("Saitama "))).toBe(true);
});

it("says what it does not know", () => {
  expect(() => engine.station("渋谷谷")).toThrow(/Did you mean: .*Shibuya \(渋谷\)/);
  expect(() => areas("大阪市")).toThrow("Unknown area");
});

it("has a different Japanese name for every place, and reads each one back", () => {
  const names = region.stations.map((s) => engine.japanese.station(s.name));
  expect(new Set(names).size).toBe(names.length);
  for (const s of region.stations) expect(engine.station(engine.japanese.station(s.name))).toBe(s.name);
  for (const place of [...engine.regions, ...engine.wards]) expect(areas(engine.japanese.area(place))).toEqual([place]);
  for (const line of new Set(region.stations.flatMap((s) => s.lines))) expect(isJapanese(engine.japanese.line(line))).toBe(true);
});
