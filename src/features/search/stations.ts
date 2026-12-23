import { isJapanese, plainJapanese, type Station } from "~/domain/engine/index.ts";

const letters = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");
const kanji = (text: string) => plainJapanese(text).replace(/駅$/, "");
const FEW = 4;

/** Station names close to something that was mistyped, the busiest first. */
export function similarStations(stations: Station[], typed: string): string[] {
  const japanese = isJapanese(typed);
  const plain = japanese ? kanji : letters;
  const text = plain(typed);
  if (!text) return [];
  // In Japanese two characters already say a lot, and one kanji that is shared is better than nothing.
  const like = (name: string) => {
    if (name.startsWith(text)) return 4;
    if (name.includes(text)) return 3;
    if (!japanese) return name.slice(0, 4) === text.slice(0, 4) ? 3 : 0;
    if (name.length > 1 && text.includes(name)) return 2;
    return name.slice(0, 2) === text.slice(0, 2) ? 2 : [...name].some((c) => /\p{Script=Han}/u.test(c) && text.includes(c)) ? 1 : 0;
  };
  const found = stations.map((s) => ({ s, how: like(plain(japanese ? s.jp : s.name)) })).filter(({ how }) => how);
  const best = Math.max(...found.map(({ how }) => how));
  return found
    .filter(({ how }) => how > 1 || best === 1)
    .sort((a, b) => b.how - a.how || b.s.lines.length - a.s.lines.length)
    .slice(0, FEW)
    .map(({ s }) => s.name);
}
