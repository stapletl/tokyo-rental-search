import type { Team } from "~/domain/agency/index.ts";
import type { Format } from "~/i18n/en/format.ts";
import type { StaffWords } from "~/i18n/en/staff.ts";
import { Glyph } from "./Glyph.tsx";
import { AGENCY, PROJECTS, READY_MADE, SCENES, type System, scenesOf, type View } from "./scenes.ts";

interface Props {
  account: Team;
  words: StaffWords;
  format: Format;
  onOpen(view: View): void;
}

/** One project: its chats, and what all of them start with. */
export function Project({ id, account, words: { scenes, teams, systems, day }, format, onOpen }: Props & { id: Team }) {
  const mine = scenesOf(account);
  const chats = scenes(account).filter((scene) => mine.includes(scene.id) && SCENES[scene.id].team === id);
  const used = new Set(
    chats.flatMap(({ turns }) => turns.flatMap(({ calls = [], approve }): System[] => [...calls.map(([, , system]) => system), ...(approve ? [approve.system] : [])])),
  );
  const { name, about, instructions, scheduled } = teams[id];
  return (
    <div className="project">
      <div>
        <h2>{name}</h2>
        <p>{about}</p>
        <div className="composer" data-ended>
          <span>{day.newIn(name)}</span>
          <button type="button" className="send" disabled aria-label={day.newIn(name)}>
            <Glyph name="send" />
          </button>
        </div>
        <h3>{day.recents}</h3>
        <ul className="rows">
          {chats
            .toSorted((a, b) => SCENES[b.id].day.localeCompare(SCENES[a.id].day))
            .map((chat) => (
              <li key={chat.id}>
                <button type="button" onClick={() => onOpen({ kind: "chat", id: chat.id })}>
                  <span>{chat.name}</span> <small>{format.day(SCENES[chat.id].day)}</small>
                </button>
              </li>
            ))}
        </ul>
      </div>
      <dl>
        <dt>{day.instructions}</dt>
        <dd>{instructions}</dd>
        <dt>{day.context}</dt>
        {[...AGENCY, ...READY_MADE]
          .filter((system) => used.has(system))
          .map((system) => (
            <dd key={system}>
              <Glyph name={system} /> {systems[system]}
            </dd>
          ))}
        <dt>{day.scheduled}</dt>
        <dd>{scheduled}</dd>
      </dl>
    </div>
  );
}

/** All projects that someone is in. */
export const Projects = ({ account, words: { teams, day }, onOpen }: Omit<Props, "format">) => (
  <div className="project">
    <div>
      <h2>{day.projects}</h2>
      <ul className="rows">
        {PROJECTS[account].map((id) => (
          <li key={id}>
            <button type="button" onClick={() => onOpen({ kind: "project", id })}>
              <Glyph name="projects" /> <span>{teams[id].name}</span> <small>{teams[id].about}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  </div>
);
