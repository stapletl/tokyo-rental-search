import type { AboutWords } from "./AboutPage.tsx";
import type { Moment, Name, Scene } from "./moments.ts";

/** From when on the check has looked at the filters, and at the forgotten one after all. */
const CHECKED: Name[] = ["check", "again", "filled", "recheck", "homes", "end"];
const SECOND: Name[] = ["recheck", "homes", "end"];
const MISSING: Name[] = ["check", "again", "filled"];

interface Props {
  text: string;
  tags: string[];
  words: AboutWords["search"];
  scene: Scene;
  moment: Moment;
  /** Whether it is the one that the AI leaves out at first. */
  forgotten: boolean;
  /** Whether the check looks for it: it only knows plain words. */
  checks: boolean;
}

/** One wish: its words in the request, the filters that the AI makes of it, and what the check says. */
export function Wish({ text, tags, words, scene: { view, checked }, moment: { name }, forgotten, checks }: Props) {
  const slips = forgotten && view === "site";
  /** Without the check, only the finished picture shows what is missing. */
  const missing = slips && (checked ? MISSING.includes(name) : name === "end");
  const written = slips ? checked && name !== "check" && CHECKED.includes(name) : name === "ai" || CHECKED.includes(name);
  const ticked = checks && checked && view === "site" && (slips ? SECOND : CHECKED).includes(name);
  const [before, after] = slips ? text.split(words.forgotten.words) : [text];
  return (
    <li className={missing ? (written ? "missing filled" : "missing") : undefined}>
      <span>
        {before}
        {after !== undefined && (
          <>
            <mark>{words.forgotten.words}</mark>
            {after}
          </>
        )}
      </span>
      <span className="slots">
        {tags.map((tag) => (
          <span key={tag} className={written ? "written" : undefined}>
            <span aria-hidden={!written}>{tag}</span>
          </span>
        ))}
      </span>
      <span className="ok">
        {missing && checked && <b>{words.forgotten.missing}</b>}
        {ticked && (
          <span>
            <svg viewBox="0 0 24 24" role="img" aria-label={words.ticks.first}>
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            {slips && words.ticks.second}
          </span>
        )}
      </span>
    </li>
  );
}
