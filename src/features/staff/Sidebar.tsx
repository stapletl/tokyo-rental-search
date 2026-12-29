import { type Ref, useRef, useState } from "react";
import type { Team } from "~/domain/agency/index.ts";
import type { StaffWords } from "~/i18n/en/staff.ts";
import { useDismiss } from "~/ui/useDismiss.ts";
import { type ChatApp, viewOf } from "./chatApp.ts";
import { Glyph } from "./Glyph.tsx";
import { ACCOUNTS, PROJECTS, SCENES, scenesOf, type View } from "./scenes.ts";

interface Props {
  app: ChatApp;
  words: StaffWords;
  searchButton: Ref<HTMLButtonElement>;
  onOpen(view: View): void;
  onSearch(): void;
  onSwitch(account: Team): void;
  /** Whether the list of accounts was opened before, and what to do when it is. */
  known: boolean;
  onKnown(): void;
}

/** The projects of whoever is signed in, with their chats, and the account at the bottom. */
export function Sidebar({ app, words: { scenes, teams, day }, searchButton, onOpen, onSearch, onSwitch, known, onKnown }: Props) {
  const [unfolded, setUnfolded] = useState(true);
  const view = viewOf(app);
  const mine = scenesOf(app.account);
  const names = Object.fromEntries(scenes(app.account).map(({ id, name }) => [id, name]));
  return (
    <div className="side" id="side">
      <div className="menu">
        <button type="button" className="new" disabled>
          <Glyph name="plus" /> {day.new}
        </button>
        <button type="button" className="find" ref={searchButton} aria-haspopup="dialog" onClick={onSearch}>
          <Glyph name="search" /> <span>{day.search}</span>
        </button>
        <button type="button" className="all" aria-pressed={view.kind === "projects"} onClick={() => onOpen({ kind: "projects" })}>
          <Glyph name="projects" /> {day.projects}
        </button>
      </div>
      <button type="button" className="pinned" aria-expanded={unfolded} aria-controls="pinned" onClick={() => setUnfolded(!unfolded)}>
        {day.teams} <Glyph name="down" />
      </button>
      <div className="teams" id="pinned">
        {PROJECTS[app.account].map((id) => (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a row everywhere
          <div key={id} role="group" aria-label={teams[id].name}>
            <button type="button" className="folder" data-project={id} aria-pressed={view.kind === "project" && view.id === id} onClick={() => onOpen({ kind: "project", id })}>
              <Glyph name="projects" /> <span>{teams[id].name}</span>
            </button>
            {mine
              .filter((each) => SCENES[each].team === id)
              .map((each) => (
                <button
                  key={each}
                  type="button"
                  className="talk"
                  data-scene={each}
                  aria-pressed={view.kind === "chat" && view.id === each}
                  onClick={() => onOpen({ kind: "chat", id: each })}
                >
                  <span>{names[each]}</span>
                </button>
              ))}
          </div>
        ))}
      </div>
      <Account account={app.account} teams={teams} day={day} onSwitch={onSwitch} known={known} onKnown={onKnown} />
    </div>
  );
}

const Face = ({ account, teams }: { account: Team; teams: StaffWords["teams"] }) => (
  <i data-face={account} aria-hidden="true">
    {teams[account].user[0]}
  </i>
);

interface AccountProps extends Pick<Props, "onSwitch" | "known" | "onKnown"> {
  account: Team;
  teams: StaffWords["teams"];
  day: StaffWords["day"];
}
/** Who is signed in, and who else there is. It draws attention to itself until it was opened once. */
function Account({ account, teams, day, onSwitch, known, onKnown }: AccountProps) {
  const [open, setOpen] = useState(false);
  const place = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useDismiss(place, open, (byEscape) => {
    setOpen(false);
    if (byEscape) button.current?.focus();
  });
  return (
    <div className="account" ref={place}>
      <button
        type="button"
        className="user"
        ref={button}
        aria-expanded={open}
        aria-controls="accounts"
        data-new={!known || undefined}
        onClick={() => {
          setOpen(!open);
          onKnown();
        }}
      >
        {!known && <span className="tip">{day.tip}</span>}
        <Face account={account} teams={teams} /> {teams[account].user} <small>· {teams[account].name}</small> <Glyph name="down" />
      </button>
      {open && (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a list everywhere
        <div id="accounts" role="group" aria-label={day.accounts}>
          <small>{day.accounts}</small>
          {ACCOUNTS.map((id) => (
            <button
              key={id}
              type="button"
              data-account={id}
              aria-pressed={id === account}
              onClick={() => {
                setOpen(false);
                button.current?.focus();
                onSwitch(id);
              }}
            >
              <Face account={id} teams={teams} /> {teams[id].user} <small>{teams[id].name}</small> {id === account && <Glyph name="yes" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
