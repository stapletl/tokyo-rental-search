import { expect, it } from "vitest";
import type { Listing } from "~/domain/engine/index.ts";
import listings from "../../../data/listings.json" with { type: "json" };
import rooms from "../../../data/rooms.json" with { type: "json" };
import { createPlan, DEGREES, modelOf, type RoomRecords, roomsOf, viewsOf } from "./index.ts";

const homes = listings as unknown as Listing[];
const records = rooms as unknown as RoomRecords;
const planOf = (home: Listing) => modelOf(createPlan(home, records[home.id]));
const viewsFor = (home: Listing) => viewsOf(planOf(home));

it("a home is seen from its four sides, or from two corners instead of its short sides", () => {
  const kinds = homes.map((home) => viewsFor(home).join(" "));
  expect([...new Set(kinds)].sort()).toEqual(["n e s w", "n ne s sw", "nw e se w"]);
  for (const home of homes.filter((h) => h.floors_inside > 1)) expect(viewsFor(home)).toEqual(["n", "e", "s", "w"]);
});

it("the photos go round the home, each opposite another", () => {
  for (const home of homes) {
    const [a, b, c, d] = viewsFor(home).map((view) => DEGREES[view]);
    expect([Math.abs(a - c), d - b]).toEqual([180, 180]);
  }
});

it("which sides are short depends on where north is", () => {
  const room = { type: "r" as const, area: 24, name: "Room", rects: [[0, 0, 8, 3] as [number, number, number, number]] };
  const floor = { rooms: [room], open: [], fix: [], bal: null, park: null, cut: null, walls: [], at: () => 0 };
  const facing = (degrees: number) => viewsOf({ floors: [floor], north: [Math.sin((degrees * Math.PI) / 180), -Math.cos((degrees * Math.PI) / 180)] }).join(" ");
  expect(facing(0)).toBe("n ne s sw"); // north is up the page, and the home runs from west to east
  expect(facing(90)).toBe("nw e se w");
  expect(facing(180)).toBe("n ne s sw");
  expect(facing(45)).toBe("n e s w"); // it has no side that faces a compass point
});

it("every main room gets one photo: the main room first, then the kitchen, and the bath last", () => {
  const counts = homes.map((home) => {
    const plan = planOf(home);
    const views = roomsOf(plan);
    const main = plan.floors.flatMap(({ rooms }, level) => rooms.flatMap(({ type, area }, room) => ("lrtkbu".includes(type) && area >= 1.2 ? [`${level}-${room}`] : [])));
    expect(views.map(({ k }) => k).sort(), home.id).toEqual(main.sort());
    for (const { k, level, room, type } of views) expect([k, type]).toEqual([`${level}-${room}`, plan.floors[level].rooms[room].type]);
    // One letter for each room, in the order of the gallery.
    expect(views.map(({ type }) => type).join(""), home.id).toMatch(plan.studio ? /^rk?[bu]*$/ : /^l?k?r*t*[bu]*$/);
    return views.length;
  });
  expect([Math.min(...counts), Math.max(...counts), counts.reduce((a, b) => a + b)]).toEqual([2, 6, 4498]);
});

it("rooms of a kind are counted from the largest, and a single one has no number", () => {
  for (const home of homes) {
    const plan = planOf(home);
    const views = roomsOf(plan);
    for (const kind of new Set(views.map(({ type }) => type))) {
      const alike = views.filter(({ type }) => type === kind);
      const areas = alike.map(({ level, room }) => plan.floors[level].rooms[room].area);
      expect(areas, home.id).toEqual(areas.toSorted((a, b) => b - a));
      expect(alike.map(({ number }) => number)).toEqual(alike.length > 1 ? alike.map((_, i) => i + 1) : [undefined]);
    }
  }
});
