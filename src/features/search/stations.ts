import type { Station } from "~/domain/engine/index.ts";

const letters = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");

/** Station names close to something that was mistyped, the busiest first. */
export function similarStations(stations: Station[], typed: string): string[] {
  const text = letters(typed);
  if (!text) return [];
  const starts = (s: Station) => Number(s.name.toLowerCase().startsWith(text));
  return stations
    .filter((s) => {
      const name = letters(s.name);
      return name.includes(text) || name.slice(0, 4) === text.slice(0, 4);
    })
    .sort((a, b) => starts(b) - starts(a) || b.lines.length - a.lines.length)
    .slice(0, 4)
    .map((s) => s.name);
}
