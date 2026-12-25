import type { Comparison, Legs, Vibe } from "~/domain/engine/index.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { hasFeature, layoutName } from "~/features/listings/describe.ts";
import { wishName } from "~/features/search/filters.ts";
import type { Results } from "~/features/search/results.ts";
import type { Lang } from "~/i18n/index.ts";

type Home = Comparison["listings"][number];
export interface Row {
  name: string;
  cells: { text: string; best: boolean }[];
}

/** Walking and cycling times are left out when every home is further than this. */
const MOST_MINUTES = 60;

/** The comparison as rows of text. The best in each row is marked, unless all homes are level. */
export function compareRows({ engine, home }: Catalogue, { args, fitOf }: Results, { listings: homes, winners }: Comparison, lang: Lang): Row[] {
  const { words, names } = lang;
  const { format } = words;
  const { compare, ...say } = words.homes;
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
        [compare.walkTo, "walk"],
        [compare.cycleTo, "bike"],
      ] as const
    )
      .filter(([, k]) => homes.some((h) => legsOf(h)[k] <= MOST_MINUTES))
      .map(([how, k]) =>
        row(
          how(to),
          (h) => format.duration(legsOf(h)[k]),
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
            compare.fit,
            (h) => compare.percent(fitOfHome(h) ?? 0),
            most((h) => fitOfHome(h) ?? 0),
          ),
        ]
      : []),
    row(compare.where, (h) => compare.place(names.address(h.area), names.station(h.station))),
    row(
      compare.monthly,
      (h) => format.price(h.monthly_total),
      most((h) => -h.monthly_total),
    ),
    row(compare.moveIn, (h) => format.exact(h.move_in_cost), winners.lowest_move_in_cost),
    row(compare.real, (h) => format.exact(h.effective_monthly_cost), winners.lowest_effective_monthly_cost),
    row(compare.size, (h) => format.size(h.size_m2), winners.largest),
    row(compare.layout, (h) => layoutName(h, words)),
    row(compare.built, (h) => compare.year(h.year_built), winners.newest),
    row(say.bath, (h) => (hasFeature(h, "separate bath and toilet") ? say.bathSeparate : compare.bathTogether)),
    row(say.elevator, (h) => (hasFeature(h, "elevator") ? say.yes : say.no)),
    row(compare.pets, (h) => say.pets[h.pets].compare),
    row(compare.available, (h) => format.date(h.available_from)),
    row(compare.walkToStation, (h) => format.minutes(h.walk_minutes), winners.shortest_walk),
    ...(dest
      ? [
          row(compare.to(names.stop(dest)), (h) => format.minutes(h.commute?.minutes ?? 0), winners.shortest_commute),
          ...legs(names.stop(dest), (h) => engine.trip(home(h.id), dest)),
        ]
      : []),
    ...(near ? legs(near.place ?? say.point, (h) => engine.legs(home(h.id), near)) : []),
    ...rated.map((k) =>
      row(
        wishName(k, lang),
        (h) => say.ofTen(h.scores[k]),
        most((h) => h.scores[k]),
      ),
    ),
  ];
}
