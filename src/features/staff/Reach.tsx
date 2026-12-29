import type { Team } from "~/domain/agency/index.ts";
import type { StaffWords } from "~/i18n/en/staff.ts";
import { Glyph } from "./Glyph.tsx";
import { AGENCY, CLOSED, PERSONAL, READY_MADE, type System } from "./scenes.ts";

/** What the AI reaches for whoever is signed in: the agency's own MCP server, and connectors that exist already. What the chat uses lights up. */
export function Reach({ account, used, words: { day, systems } }: { account: Team; used: readonly System[]; words: StaffWords }) {
  const closed = CLOSED[account];
  const list = (names: readonly System[]) => (
    <ul>
      {names.map((system) => (
        <li key={system} className={closed.includes(system) ? "closed" : used.includes(system) ? "on" : undefined}>
          <Glyph name={closed.includes(system) ? "lock" : system} /> {systems[system]}
          {closed.includes(system) ? <small>{day.closed}</small> : PERSONAL.includes(system) && <small>{account === "sales" ? day.own : day.whose}</small>}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="reach">
      <p className="wire" aria-hidden="true">
        <span>MCP</span>
      </p>
      <div className="servers">
        <div>
          <b>{day.agency[0]}</b>
          <small>{day.agency[1]}</small>
          {list(AGENCY)}
        </div>
        <div>
          <b>{day.readyMade[0]}</b>
          <small>{day.readyMade[1]}</small>
          {list(READY_MADE)}
        </div>
      </div>
    </div>
  );
}
