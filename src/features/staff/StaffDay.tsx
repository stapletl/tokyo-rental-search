import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Brief } from "~/features/brief/Brief.tsx";
import type { Format } from "~/i18n/en/format.ts";
import type { StaffWords } from "~/i18n/en/staff.ts";
import { wordsIn } from "~/i18n/index.ts";
import type { Locale } from "~/i18n/locale.ts";
import { announce } from "~/ui/announce.ts";
import { Drawing } from "~/ui/Drawing.tsx";
import { scrollBehavior } from "~/ui/motion.ts";
import type { Call, Found } from "./desk.ts";
import { exchanges } from "./exchanges.ts";
import { Glyph } from "./Glyph.tsx";
import { AGENCY, INQUIRIES, type Item, READY_MADE, type Scene, type Source, type System } from "./scenes.ts";

const MENU = ["plus", "search", "projects", "library", "plugins", "more"] as const;

/** What the homes answer in the chats, asked for once in the browser. */
function useAnswers(locale: Locale): Found | "waiting" | "failed" {
  const [found, setFound] = useState<Found | "waiting" | "failed">("waiting");
  useEffect(() => {
    let here = true;
    import("./desk.ts")
      .then(({ askHomes }) => askHomes(locale))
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

/** A chat for each team in one chat app, and beside it what the AI reaches over MCP. */
export function StaffDay({ words, locale, format }: { words: StaffWords; locale: Locale; format: Format }) {
  const { scenes, day } = words;
  const [now, setNow] = useState(0);
  /** What the visitor answered in this chat. */
  const [allowed, setAllowed] = useState<boolean>();
  const found = useAnswers(locale);
  const frame = useRef<HTMLDivElement>(null);
  const scene = scenes[now];
  const next = (now + 1) % scenes.length;

  function open(to: number) {
    setNow(to);
    setAllowed(undefined);
    announce(`${scenes[to].team}: ${scenes[to].name}`);
    // The message box is at the bottom, and the new chat begins at the top.
    if (frame.current && frame.current.getBoundingClientRect().top < 0) frame.current.scrollIntoView({ block: "start", behavior: scrollBehavior() });
  }

  return (
    <section className="day" aria-label={day.label}>
      <div className="stage">
        <div className="chatapp" ref={frame}>
          <div className="side">
            <p className="titlebar" aria-hidden="true">
              <i className="lights" />
              <Glyph name="sidebar" />
              <Glyph name="back" />
              <Glyph name="forward" />
              <span className="modes">
                <Glyph name="chats" />
                <Glyph name="code" />
              </span>
            </p>
            <ul className="menu" aria-hidden="true">
              {MENU.map((name) => (
                <li key={name}>
                  <Glyph name={name} /> {day.menu[name]}
                </li>
              ))}
            </ul>
            <small id="teams">
              {day.teams} <Glyph name="down" />
            </small>
            {/* Each team is a project, with its chat in it. */}
            {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a row everywhere */}
            <div role="group" aria-labelledby="teams">
              {scenes.map(({ id, team, name }, i) => (
                <button key={id} type="button" data-scene={i} aria-pressed={i === now} onClick={() => open(i)}>
                  <b>
                    <Glyph name="projects" /> {team}
                  </b>
                  <span>
                    {name} <Glyph name="more" />
                  </span>
                </button>
              ))}
            </div>
            <p className="user" aria-hidden="true">
              <i>{scene.user[0]}</i> {scene.user} <small>· {scene.team}</small> <Glyph name="down" /> <Glyph name="devices" />
            </p>
          </div>
          <div className="pane">
            <p className="chatname">
              <b>{scene.name}</b> <Glyph name="more" /> <span className="picture">{day.picture}</span>
              <span className="actions" aria-hidden="true">
                <Glyph name="share" /> {day.share} <Glyph name="list" /> <Glyph name="panel" />
              </span>
            </p>
            <Chat key={now} scene={scene} words={words} locale={locale} format={format} found={found}>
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
            {/* What the next team asks is ready in the message box, so sending it goes on to their chat. */}
            <button type="button" className="composer" data-next onClick={() => open(next)}>
              <Glyph name="plus" />
              <span>{day.next(scenes[next].team, scenes[next].ask)}</span>
              <Glyph name="mic" />
              <i>
                <Glyph name="send" />
              </i>
            </button>
            <p className="under" aria-hidden="true">
              {day.mistakes} <b>{day.model}</b>
            </p>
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
  locale: Locale;
  format: Format;
  found: Found | "waiting" | "failed";
  children: React.ReactNode;
}
function Chat({ scene, words, locale, format, found, children }: ChatProps) {
  const { ask, brief, calls, say, shows, draft } = scene;
  const real = typeof found === "object" ? found : undefined;
  const opened = real && exchanges(scene, real);
  return (
    <div className="chat">
      <div className="ask">
        {brief && <Brief facts={brief} words={wordsIn(locale).brief} />}
        <p>{ask}</p>
      </div>
      <details className="calls turn" style={at(1)}>
        <summary>
          {words.day.used(calls.length)} <Glyph name="forward" />
        </summary>
        <ul>
          {calls.map(([tool, what, system]) => (
            <li key={tool}>
              <details>
                <summary>
                  <Glyph name={system} /> {what} <Glyph name="forward" />
                </summary>
                {opened?.[tool].map((call) => (
                  <Exchange key={JSON.stringify(call.sent)} call={call} day={words.day} />
                ))}
              </details>
            </li>
          ))}
        </ul>
      </details>
      <p className="says turn" style={at(3)}>
        {say}
      </p>
      <div className="turn" style={at(4)}>
        {Array.isArray(shows) ? (
          <List items={shows} />
        ) : typeof shows === "object" ? (
          <Sources {...shows} day={words.day} />
        ) : real ? (
          <Homes {...real} words={words} format={format} />
        ) : (
          <p className="s">{found === "failed" ? words.day.failed : words.day.loading}</p>
        )}
      </div>
      {draft && (
        <div className="letter turn" style={at(6)}>
          <small>{draft.to}</small>
          <p lang={draft.lang}>{draft.text}</p>
        </div>
      )}
      <div className="turn" style={at(7)}>
        {children}
      </div>
    </div>
  );
}

/** One call, as it was sent and answered. */
const Exchange = ({ call: { sent, received }, day }: { call: Call; day: StaffWords["day"] }) => (
  <dl>
    <dt>{day.sent}</dt>
    <dd>
      <pre>{JSON.stringify(sent, null, 2)}</pre>
    </dd>
    <dt>{day.received}</dt>
    <dd>
      <pre>{JSON.stringify(received, null, 2)}</pre>
    </dd>
  </dl>
);

/** The homes that the real search found for the client in the story, with their floor plans. */
function Homes({ calls, lang: { names }, plans, textures, words, format }: Found & { words: StaffWords; format: Format }) {
  const { results } = calls.sales[0].received;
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
    {items.map(({ title, note, open }) => (
      <li key={title}>
        {open ? <i aria-hidden="true">!</i> : <Glyph name="yes" />}
        <b>{title}</b> {note && <small>{note}</small>}
      </li>
    ))}
  </ul>
);

/** For each source, how many of its inquiries became contracts. The longest bar fills its row. */
function Sources({ sources, day }: { sources: Record<Source, string>; day: StaffWords["day"] }) {
  const share = (source: Source) => INQUIRIES[source].contracts / INQUIRIES[source].inquiries;
  const names = Object.keys(INQUIRIES) as Source[];
  const most = Math.max(...names.map(share));
  return (
    <figure className="sources">
      <figcaption>{day.became}</figcaption>
      <ul>
        {names.map((source) => (
          <li key={source}>
            <b>{sources[source]}</b> <small>{day.of(INQUIRIES[source].contracts, INQUIRIES[source].inquiries)}</small> <strong>{Math.round(share(source) * 100)}%</strong>
            <i style={{ "--share": share(source) / most } as CSSProperties} />
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** What the AI reaches: the agency's own MCP server, and connectors that exist already. What a chat uses lights up as it is called. */
function Reach({ scene: { calls, closed, approve }, words: { day, systems }, allowed }: { scene: Scene; words: StaffWords; allowed?: boolean }) {
  const list = (names: readonly System[]) => (
    <ul>
      {names.map((system) => {
        const on = calls.some(([, , used]) => used === system) || (allowed && approve.system === system);
        return (
          <li key={system} className={closed.includes(system) ? "closed" : on ? "on" : undefined} style={at(1)}>
            <Glyph name={closed.includes(system) ? "lock" : system} /> {systems[system]}
            {closed.includes(system) && <small>{day.closed}</small>}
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
      </div>
    </div>
  );
}
