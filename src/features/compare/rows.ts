import type { Comparison, Legs, Vibe } from "~/domain/engine/index.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { hasFeature } from "~/features/listings/describe.ts";
import { wishName } from "~/features/search/filters.ts";
import { areaName, duration, layoutName, longDate, stationName, yen } from "~/features/search/format.ts";
import { placeName, type Results } from "~/features/search/results.ts";

type Home = Comparison["listings"][number];
export interface Row {
  name: string;
  cells: { text: string; best: boolean }[];
}

const PETS = { none: "No", "small dog or cat": "Small dog or cat", "small dog only": "Small dog", "cat only": "Cat" };
/** Walking and cycling times are left out when every home is further than this. */
const MOST_MINUTES = 60;

/** The comparison as rows of text. The best in each row is marked, unless all homes are level. */
export function compareRows({ engine, home }: Catalogue, { args, fitOf }: Results, { listings: homes, winners }: Comparison): Row[] {
  const { commute_to: dest, near, prefer } = args;
  const most = (f: (h: Home) => number) => homes.reduce((a, b) => (f(b) > f(a) ? b : a)).id;
  const row = (name: string, text: (h: Home) => string | number, winner?: string): Row => {
    const cells = homes.map((h) => String(text(h)));
    const best = cells[homes.findIndex((h) => h.id === winner)];
    const level = new Set(cells).size === 1;
    return { name, cells: cells.map((t) => ({ text: t, best: winner !== undefined && !level && t === best })) };
  };
  const legs = (to: string, legsOf: (h: Home) => Legs) =>
    (
      [
        ["Walk", "walk"],
        ["Cycle", "bike"],
      ] as const
    )
      .filter(([, k]) => homes.some((h) => legsOf(h)[k] <= MOST_MINUTES))
      .map(([how, k]) =>
        row(
          `${how} to ${to}`,
          (h) => duration(legsOf(h)[k]),
          most((h) => -legsOf(h)[k]),
        ),
      );

  const fitOfHome = (h: Home) => fitOf(home(h.id));
  const asked = Object.entries(prefer ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
  const rated = [...new Set([...asked.filter((k) => k in homes[0].scores), "quiet"])] as Vibe[];

  return [
    ...(homes.every((h) => fitOfHome(h) !== undefined)
      ? [
          row(
            "Fit",
            (h) => `${fitOfHome(h)}%`,
            most((h) => fitOfHome(h) ?? 0),
          ),
        ]
      : []),
    row("Where", (h) => `${areaName(h.area)}, ${h.station}`),
    row(
      "Monthly",
      (h) => yen(h.monthly_total),
      most((h) => -h.monthly_total),
    ),
    row("Move-in cost", (h) => yen(h.move_in_cost), winners.lowest_move_in_cost),
    row("Real monthly cost over 2 years", (h) => yen(h.effective_monthly_cost), winners.lowest_effective_monthly_cost),
    row("Size", (h) => `${h.size_m2} m²`, winners.largest),
    row("Layout", layoutName),
    row("Built", (h) => h.year_built, winners.newest),
    row("Bath and toilet", (h) => (hasFeature(h, "separate bath and toilet") ? "Separate" : "Same room")),
    row("Elevator", (h) => (hasFeature(h, "elevator") ? "Yes" : "No")),
    row("Pets", (h) => PETS[h.pets]),
    row("Available", (h) => longDate(h.available_from)),
    row("Walk to station", (h) => `${h.walk_minutes} min`, winners.shortest_walk),
    ...(dest
      ? [row(`To ${stationName(dest)}`, (h) => `${h.commute?.minutes} min`, winners.shortest_commute), ...legs(stationName(dest), (h) => engine.trip(home(h.id), dest))]
      : []),
    ...(near ? legs(placeName(near), (h) => engine.legs(home(h.id), near)) : []),
    ...rated.map((k) =>
      row(
        wishName(k),
        (h) => `${h.scores[k]} of 10`,
        most((h) => h.scores[k]),
      ),
    ),
  ];
}
