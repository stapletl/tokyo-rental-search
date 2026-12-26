import type { Dataset, Operator } from "./types.ts";
import { fail, isJapanese, plain, plainJapanese } from "./words.ts";

/** Who runs a line, by how its Japanese name starts. JR's names don't say. */
const STARTS: [Operator, RegExp][] = [
  ["Tokyo Metro", /^東京メトロ/],
  ["Toei", /^(都営|都電|日暮里)/],
  ["Tokyu", /^東急/],
  ["Keio", /^京王/],
  ["Odakyu", /^小田急/],
  ["Seibu", /^西武/],
  ["Tobu", /^東武/],
  ["Keisei", /^京成/],
  ["Keikyu", /^京急/],
  ["Sotetsu", /^相鉄/],
];
const JR = new Set(
  "Tokaido,Yamanote,Yokosuka,Chuo Rapid,Sobu Rapid,Keiyo,Keihin-Tohoku,Ueno-Tokyo,Nambu,Negishi,Shonan-Shinjuku,Sagami,Saikyo,Chuo-Sobu,Joban,Utsunomiya,Takasaki,Musashino,Ome,Tsurumi,JR Yokohama,Hachiko,Sotobo,Uchibo,Narita,Itsukaichi,Kawagoe".split(
    ",",
  ),
);
/** In the order of a menu: the big networks first. */
const OPERATORS: Operator[] = ["JR", ...STARTS.map(([operator]) => operator), "Other"];

/** An operator in front of a name, as people write it: "Metro Ginza", "JR中央線". */
const OPERATOR = /^(jr|(tokyo )?metro|toei|tokyu|keio|odakyu|seibu|tobu|keisei|keikyu|sotetsu)\b/i;
const OPERATOR_JP = /^(JR|(東京)?メトロ|都営(地下鉄)?|東急|京王|小田急|西武|東武|京成|京急|相鉄)/;

const words = (text: string) =>
  ` ${text
    .toLowerCase()
    .split(/[\s-]+/)
    .join(" ")} `;
/** 丸の内線 and 丸ノ内線 are one, and so are 中央・総武線 and 中央総武線. */
const japanese = (text: string) => plainJapanese(text).replaceAll("ノ", "の").replaceAll("・", "");

/** Finds train lines by the names people and models write. */
export function createLines({ stations, listings, jp }: Pick<Dataset, "stations" | "listings" | "jp">) {
  const all = [...new Set(stations.flatMap((s) => s.lines))];
  const operatorOf = (line: string): Operator => (JR.has(line) ? "JR" : (STARTS.find(([, start]) => start.test(jp.lines[line]))?.[0] ?? "Other"));

  type Way = (line: string) => boolean;
  /** From the name in full to a part of it. */
  function inEnglish(value: string): Way[] {
    const said = value.replace(/\b(lines?|railway)\b/gi, "").trim();
    // Just "line".
    if (!said) return [];
    const short = said.replace(OPERATOR, "").trim();
    const name = (line: string) => plain(line.replace(/ railway$/i, ""));
    return [
      (line) => name(line) === plain(said),
      // "Tokyu line" is any of theirs.
      (line) => !short && plain(operatorOf(line)).endsWith(plain(said)),
      (line) => name(line) === plain(short),
      (line) => plain(line.replace(OPERATOR, "")) === plain(short),
      (line) => !!short && words(line).includes(words(short)),
    ];
  }
  function inJapanese(value: string): Way[] {
    const said = japanese(value).replace(/(沿線|沿い)$/, "");
    const short = said.replace(OPERATOR_JP, "");
    const part = short.replace(/線$/, "");
    const name = (line: string) => japanese(jp.lines[line]);
    const operator = OPERATOR_JP.exec(said)?.[0];
    if (!part && !operator) return [];
    const theirs = (line: string) => !!operator && (operator === "JR" ? JR.has(line) : name(line).includes(operator.replace("地下鉄", "")));
    return [
      (line) => name(line) === said,
      (line) => !part && theirs(line),
      (line) => name(line).replace(OPERATOR_JP, "") === short,
      (line) => part.length > 1 && name(line).includes(part),
    ];
  }

  /** "Chuo Line" is two lines here, so this gives every line that a name can mean. */
  function linesIn(value: string): string[] {
    for (const way of isJapanese(value) ? inJapanese(value) : inEnglish(value)) {
      const hit = all.filter(way);
      if (hit.length) return hit;
    }
    return fail(`Unknown train line "${value}". Choose from: ${all.join(", ")}.`);
  }

  const lived = new Set(listings.map((l) => l.station));
  const withHomes = new Set(stations.filter((s) => lived.has(s.name)).flatMap((s) => s.lines));
  /** The lines that have homes, by who runs them. */
  const byOperator = OPERATORS.map((operator): [Operator, string[]] => [operator, all.filter((line) => withHomes.has(line) && operatorOf(line) === operator)]);

  return { linesIn, byOperator };
}
