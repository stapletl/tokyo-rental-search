import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { Format } from "~/i18n/en/format.ts";
import type { StaffWords } from "~/i18n/en/staff.ts";
import type { Locale } from "~/i18n/locale.ts";
import { announce } from "~/ui/announce.ts";
import { Drawing } from "~/ui/Drawing.tsx";
import { scrollBehavior } from "~/ui/motion.ts";
import type { Found } from "./desk.ts";
import { Glyph } from "./Glyph.tsx";
import { AGENCY, type Item, READY_MADE, type Scene, type System } from "./scenes.ts";

/** The real search behind the first scene, made once in the browser. */
function useSearchResult(locale: Locale): Found | "waiting" | "failed" {
  const [found, setFound] = useState<Found | "waiting" | "failed">("waiting");
  useEffect(() => {
    let here = true;
    import("./desk.ts")
      .then(({ runSearch }) => runSearch(locale))
      .then(
        (result) => here && setFound(result),
        (error) => {
          console.warn("The staff page could not load its homes", error);
          if (here) setFound("failed");
        },
      );
    return () => {
      here = false;
    };
  }, [locale]);
  return found;
}

/** When something appears, counted in steps from the start of the scene. */
const at = (step: number) => ({ "--step": step }) as CSSProperties;

/** One client's story in a chat app, and beside it what the AI reaches over MCP. */
export function StaffDay({ words, locale, format }: { words: StaffWords; locale: Locale; format: Format }) {
  const { scenes, day } = words;
  const [now, setNow] = useState(0);
  /** What the visitor answered in this scene. */
  const [allowed, setAllowed] = useState<boolean>();
  const found = useSearchResult(locale);
  const frame = useRef<HTMLDivElement>(null);
  const scene = scenes[now];
  const next = (now + 1) % scenes.length;

  function open(to: number) {
    setNow(to);
    setAllowed(undefined);
    announce(scenes[to].name);
    // The message box is at the bottom, and the new chat begins at the top.
    if (frame.current && frame.current.getBoundingClientRect().top < 0) frame.current.scrollIntoView({ block: "start", behavior: scrollBehavior() });
  }

  return (
    <section className="day" aria-label={day.label}>
      <div className="stage">
        <div className="chatapp" ref={frame}>
          <div className="side">
            <i className="lights" aria-hidden="true" />
            <b className="appname">{day.app}</b>
            <p className="menu" aria-hidden="true">
              <Glyph name="plus" /> {day.newChat}
            </p>
            <small id="recents">{day.recents}</small>
            {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a row everywhere */}
            <div role="group" aria-labelledby="recents">
              {scenes.map(({ day: when, name }, i) => (
                <button key={name} type="button" data-scene={i} aria-pressed={i === now} onClick={() => open(i)}>
                  <small>{when}</small> {name}
                </button>
              ))}
            </div>
            <p className="user" aria-hidden="true">
              <i>{day.user[0]}</i> {day.user}
            </p>
          </div>
          <div className="pane">
            <p className="chatname">
              <b>{scene.name}</b> <span>{day.picture}</span>
            </p>
            <Chat key={now} scene={scene} words={words} format={format} found={found}>
              {allowed === undefined ? (
                <div className="approval">
                  <b>{scene.approve.title}</b>
                  <button
                    type="button"
                    className="yes"
                    onClick={() => {
                      setAllowed(true);
                      announce(scene.approve.done);
                    }}
                  >
                    {day.allow}
                  </button>
                  <button
                    type="button"
                    className="no"
                    onClick={() => {
                      setAllowed(false);
                      announce(day.denied);
                    }}
                  >
                    {day.deny}
                  </button>
                </div>
              ) : (
                <p className="done">
                  {allowed && <Glyph name="yes" />} {allowed ? scene.approve.done : day.denied}
                </p>
              )}
            </Chat>
            {/* The next thing to ask is ready in the message box, so sending it goes on with the story. */}
            <button type="button" className="composer" data-next onClick={() => open(next)}>
              <span>{next ? scenes[next].ask : day.again}</span>
              <Glyph name="plus" />
              <i>
                <Glyph name="send" />
              </i>
            </button>
          </div>
        </div>
        <Reach key={now} scene={scene} words={words} allowed={allowed} />
      </div>
      <p className="s">{day.note}</p>
    </section>
  );
}

interface ChatProps {
  scene: Scene;
  words: StaffWords;
  format: Format;
  found: Found | "waiting" | "failed";
  children: React.ReactNode;
}
function Chat({ scene, words, format, found, children }: ChatProps) {
  const { ask, email, calls, say, shows, letter } = scene;
  const real = typeof found === "object" ? found : undefined;
  return (
    <div className="chat">
      <div className="ask">
        {email && (
          <p>
            <Glyph name="email" /> {email}
          </p>
        )}
        <p>{ask}</p>
      </div>
      <details className="calls turn" style={at(1)}>
        <summary>
          {words.day.used(calls.length)}
          {calls.map(([tool, , system]) => (
            <Glyph key={tool} name={system} />
          ))}
        </summary>
        <ul>
          {calls.map(([tool, what, system]) => (
            <li key={tool}>
              {what} <code>{tool}</code>
              {system === "homes" && (
                <>
                  {" "}
                  <em className="real">{words.day.real}</em>
                  {real && <pre>{JSON.stringify({ sent: real.sent, received: real.received }, null, 2)}</pre>}
                </>
              )}
            </li>
          ))}
        </ul>
      </details>
      <p className="says turn" style={at(3)}>
        {say}
      </p>
      <div className="turn" style={at(4)}>
        {shows !== "homes" ? (
          <List items={shows} />
        ) : real ? (
          <Homes {...real} words={words} format={format} />
        ) : (
          <p className="s">{found === "failed" ? words.day.failed : words.day.loading}</p>
        )}
      </div>
      <div className="letter turn" style={at(6)}>
        <small>{letter.to}</small>
        <p lang={letter.lang}>{letter.text}</p>
      </div>
      <div className="turn" style={at(7)}>
        {children}
      </div>
    </div>
  );
}

/** The homes that the real search found for the client in the story, with their floor plans. */
function Homes({ received: { results }, lang: { names }, plans, textures, words, format }: Found & { words: StaffWords; format: Format }) {
  return (
    <>
      <Drawing className="defs" html={textures} />
      <ul className="found">
        {results.map((home, i) => (
          <li key={home.id}>
            <Drawing className="plan" html={plans[i]} />
            <b>{names.building(home.building)}</b>
            <span>{format.exact(home.monthly_total)}</span>
            <small>{home.commute && words.day.away(names.stop(home.commute.to), format.minutes(home.commute.minutes))}</small>
          </li>
        ))}
      </ul>
    </>
  );
}

const List = ({ items }: { items: Item[] }) => (
  <ul className="list">
    {items.map(({ at: time, title, note, state }) => (
      <li key={title} className={state}>
        {time ? <time>{time}</time> : !state && <Glyph name="yes" />}
        {state === "open" && <i aria-hidden="true">!</i>}
        <b>{title}</b> {note && <small>{note}</small>}
      </li>
    ))}
  </ul>
);

/** What the AI reaches: the agency's own MCP server, and connectors that exist already. What a scene uses lights up as it is called. */
function Reach({ scene: { calls, approve }, words: { day, systems }, allowed }: { scene: Scene; words: StaffWords; allowed?: boolean }) {
  const list = (names: readonly System[]) => (
    <ul>
      {names.map((system) => {
        const on = calls.some(([, , used]) => used === system) || (allowed && approve.system === system);
        return (
          <li key={system} className={on ? "on" : undefined} style={at(1)}>
            <Glyph name={system} /> {systems[system]} {system === "homes" && <em className="real">{day.real}</em>}
          </li>
        );
      })}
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
        <p className="s">{day.dashed}</p>
      </div>
    </div>
  );
}
