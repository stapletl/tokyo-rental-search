import { useEffect, useReducer, useRef, useState } from "react";
import type { Team } from "~/domain/agency/index.ts";
import type { Format } from "~/i18n/en/format.ts";
import type { StaffWords } from "~/i18n/en/staff.ts";
import type { Locale } from "~/i18n/locale.ts";
import { announce } from "~/ui/announce.ts";
import { useNarrow } from "~/ui/useNarrow.ts";
import { type Answers, Chat } from "./Chat.tsx";
import { chatApp, progressOf, START, viewOf } from "./chatApp.ts";
import { Glyph } from "./Glyph.tsx";
import { Project, Projects } from "./Project.tsx";
import { Reach } from "./Reach.tsx";
import { SearchBox } from "./SearchBox.tsx";
import { Sidebar } from "./Sidebar.tsx";
import type { Scene, System, View } from "./scenes.ts";
import { sharePage } from "./share.ts";

/** What the agency's data answers in someone's chats, asked for in the browser when they are first signed in. */
function useAnswers(locale: Locale, account: Team): Answers {
  const [found, setFound] = useState<Partial<Record<Team, Answers>>>({});
  const asked = account in found;
  useEffect(() => {
    if (asked) return;
    let here = true;
    const keep = (answers: Answers) => here && setFound((all) => ({ ...all, [account]: answers }));
    import("./desk.ts")
      .then(({ askAgency }) => askAgency(locale, account))
      .then(keep, (error) => {
        console.warn("The staff page could not load its data", error);
        keep("failed");
      });
    return () => {
      here = false;
    };
  }, [locale, account, asked]);
  return found[account] ?? "waiting";
}

/** What a chat has used so far. */
const usedIn = ({ turns }: Scene, sent: number, allowed?: boolean): System[] =>
  turns.slice(0, sent).flatMap(({ calls = [], approve }) => [...calls.map(([, , system]) => system), ...(allowed && approve ? [approve.system] : [])]);

/** The projects of an agency in one chat app, which works like a real one, and beside it what the AI reaches over MCP. */
export function StaffDay({ words, locale, format }: { words: StaffWords; locale: Locale; format: Format }) {
  const { teams, day } = words;
  const [app, dispatch] = useReducer(chatApp, START);
  // Beside the chat the sidebar is there until it is folded away. On a phone it covers the chat once it is asked for.
  const narrow = useNarrow();
  const [beside, setBeside] = useState(true);
  const [over, setOver] = useState(false);
  const covered = narrow && over;
  // A page that gets wide in between, as when a tablet is turned, doesn't come back covered.
  if (over && !narrow) setOver(false);
  const side = narrow ? over : beside;
  const [known, setKnown] = useState(false);
  const [searching, setSearching] = useState(false);
  const { account } = app;
  const view = viewOf(app);
  const found = useAnswers(locale, account);
  const scenes = words.scenes(account);
  const scene = view.kind === "chat" ? scenes.find(({ id }) => id === view.id) : undefined;
  const { sent, allowed, again = 0 } = view.kind === "chat" ? progressOf(app, view.id) : { sent: 0 };
  const fold = useRef<HTMLButtonElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const nameOf = (to: View) => (to.kind === "chat" ? (scenes.find(({ id }) => id === to.id)?.name ?? "") : to.kind === "project" ? teams[to.id].name : day.projects);

  function show(to: View) {
    announce(nameOf(to));
    if (covered) uncover();
  }
  function uncover() {
    setOver(false);
    fold.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!covered || searching) return;
    const onKey = ({ key }: KeyboardEvent) => {
      // The accounts lie above the sidebar and close first, as the search does.
      if (key === "Escape" && !document.getElementById("accounts")) uncover();
    };
    // Before the listener that closes the accounts, or one press would close both
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  });
  function open(to: View) {
    dispatch({ type: "open", view: to });
    show(to);
  }
  function go(by: -1 | 1) {
    const to = app.views[app.at + by];
    if (!to) return;
    dispatch({ type: "go", by });
    show(to);
  }
  function closeSearch() {
    setSearching(false);
    searchButton.current?.focus({ preventScroll: true });
  }

  const next = scene?.turns[sent];
  const approve = scene?.turns.at(-1)?.approve;
  function answer(yes: boolean) {
    if (!scene || !approve) return;
    dispatch({ type: "answer", id: scene.id, allowed: yes });
    announce(yes ? approve.done : day.denied);
  }

  return (
    <section className="day" aria-label={day.label}>
      <div className="stage">
        <div className="chatapp" data-beside={beside} data-over={over}>
          <div className="titlebar">
            <i className="lights" aria-hidden="true" />
            {/* While the account can't be seen, a dot says that there is something new behind it. */}
            <button
              type="button"
              className="fold"
              ref={fold}
              aria-label={day.sidebar}
              title={day.sidebar}
              aria-expanded={side}
              aria-controls="side"
              data-new={(!known && !side) || undefined}
              onClick={() => (narrow ? setOver(!over) : setBeside(!beside))}
            >
              <Glyph name={covered ? "close" : "sidebar"} />
            </button>
            <button type="button" className="back" aria-label={day.back} title={day.back} aria-disabled={!app.at} onClick={() => go(-1)}>
              <Glyph name="back" />
            </button>
            <button type="button" className="forward" aria-label={day.forward} title={day.forward} aria-disabled={app.at === app.views.length - 1} onClick={() => go(1)}>
              <Glyph name="forward" />
            </button>
          </div>
          <Sidebar
            app={app}
            words={words}
            searchButton={searchButton}
            onOpen={open}
            onSearch={() => setSearching(true)}
            known={known}
            onKnown={() => setKnown(true)}
            onSwitch={(to) => {
              dispatch({ type: "switch", account: to });
              announce(day.switched(teams[to].user, teams[to].name));
            }}
          />
          <div className="pane" inert={covered}>
            <div className="chatname">
              {view.kind === "project" && (
                <button type="button" className="up" onClick={() => open({ kind: "projects" })}>
                  <Glyph name="back" /> {day.projects}
                </button>
              )}
              <b>{nameOf(view)}</b> <span className="picture">{day.picture}</span>
              <button type="button" className="share" aria-label={day.share} onClick={() => sharePage(day)}>
                <Glyph name="share" /> <span>{day.share}</span>
              </button>
            </div>
            {view.kind === "projects" && <Projects account={account} words={words} onOpen={open} />}
            {view.kind === "project" && <Project id={view.id} account={account} words={words} format={format} onOpen={open} />}
            {scene && (
              <>
                <Chat
                  key={`${account} ${scene.id} ${again}`}
                  scene={scene}
                  sent={sent}
                  words={words}
                  locale={locale}
                  format={format}
                  found={found}
                  allowed={allowed}
                  onAnswer={answer}
                />
                {/* The next message is ready in the message box, all of which sends it. After the last one the chat can start again. */}
                <div className="composer" data-ended={!next || undefined}>
                  <span aria-hidden={next && true}>
                    {next ? next.ask : day.ended}{" "}
                    {!next && (
                      <button
                        type="button"
                        className="again"
                        onClick={() => {
                          // This button goes. The one beside it stays, and sends the next message again.
                          sendButton.current?.focus({ preventScroll: true });
                          dispatch({ type: "restart", id: scene.id });
                        }}
                      >
                        {day.restart}
                      </button>
                    )}
                  </span>
                  <button
                    type="button"
                    className="send"
                    data-send
                    ref={sendButton}
                    aria-disabled={!next}
                    aria-label={next ? day.send(next.ask) : day.ended}
                    onClick={() => {
                      if (!next) return;
                      dispatch({ type: "send", id: scene.id, turns: scene.turns.length });
                      announce(next.say);
                    }}
                  >
                    <Glyph name="send" />
                  </button>
                </div>
                <p className="under" aria-hidden="true">
                  {day.mistakes}
                </p>
              </>
            )}
          </div>
          {searching && (
            <SearchBox
              app={app}
              words={words}
              onClose={closeSearch}
              onOpen={(to) => {
                closeSearch();
                open(to);
              }}
            />
          )}
        </div>
        <Reach key={account} account={account} used={scene ? usedIn(scene, sent, allowed) : []} words={words} />
      </div>
      <p className="s">{day.note}</p>
    </section>
  );
}
