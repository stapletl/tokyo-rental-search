import { useRouter } from "@tanstack/react-router";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { Averages, Source, Sources } from "~/domain/agency/index.ts";
import type { SearchArgs, Summary } from "~/domain/engine/index.ts";
import { Brief } from "~/features/brief/Brief.tsx";
import type { Format } from "~/i18n/en/format.ts";
import type { StaffWords } from "~/i18n/en/staff.ts";
import { wordsIn } from "~/i18n/index.ts";
import { type Locale, searchPath } from "~/i18n/locale.ts";
import { Drawing } from "~/ui/Drawing.tsx";
import { scrollBehavior } from "~/ui/motion.ts";
import type { Call, Step } from "./asks.ts";
import type { Found } from "./desk.ts";
import { exchanges } from "./exchanges.ts";
import { Glyph } from "./Glyph.tsx";
import { Mail } from "./Mail.tsx";
import bath from "./photos/bath.webp";
import bedroom from "./photos/bedroom.webp";
import kitchen from "./photos/kitchen.webp";
import { type Approval, type Item, PHOTOS, type Scene, type SceneId, type System, type ToolCall, type Turn } from "./scenes.ts";

const FILES = { kitchen, bedroom, bath };

/** What the agency's data answered, or why there is nothing yet. */
export type Answers = Found | "waiting" | "failed";

interface Shared {
  words: StaffWords;
  locale: Locale;
  format: Format;
  found: Answers;
  /** The answer to what the AI asks for at the end, and what takes it. */
  allowed?: boolean;
  onAnswer(allowed: boolean): void;
}

/** When something appears, counted in steps from when the message was sent. */
const at = (step: number) => ({ "--step": step }) as CSSProperties;

/** One chat as far as it has come. What was sent last comes into view, and only that is animated. */
export function Chat({ scene: { id, turns }, sent, ...shared }: Shared & { scene: Scene; sent: number }) {
  const { allowed } = shared;
  const chat = useRef<HTMLDivElement>(null);
  /** How far it was when it was opened. */
  const [before] = useState({ sent, allowed });
  useEffect(() => {
    const turn = chat.current?.lastElementChild as HTMLElement | null;
    if (!chat.current || !turn || sent === 1) return;
    // Down to the end, or only to the message if the reply is longer than the window. What an approval led to is always at the end.
    const top = allowed === undefined ? turn.offsetTop - 24 : chat.current.scrollHeight;
    chat.current.scrollTo({ top, behavior: sent === before.sent && allowed === before.allowed ? "auto" : scrollBehavior() });
  }, [sent, allowed, before]);
  return (
    <div className="chat" ref={chat}>
      {turns.slice(0, sent).map((turn, i) => (
        <Message key={turn.ask} id={id} i={i} turn={turn} still={i < before.sent && before.sent > 1} {...shared} />
      ))}
    </div>
  );
}

/** A message, and the reply to it. */
function Message({ id, i, turn, still, ...shared }: Shared & { id: SceneId; i: number; turn: Turn; still: boolean }) {
  const { words, locale, format, found, allowed, onAnswer } = shared;
  const { photos, ask, brief, calls, say, shows, mail, draft, approve } = turn;
  const { day } = words;
  const real = typeof found === "object" ? found : undefined;
  const step = real?.stories[id]?.[i] as Step | undefined;
  const toolUse = ([tool, what, system]: ToolCall) => <ToolUse what={what} system={system} calls={real ? exchanges(id, i, tool, real) : []} day={day} />;
  return (
    <div className="message" data-still={still || undefined}>
      <div className="ask">
        {photos && (
          <div className="photos">
            {PHOTOS.map((name) => (
              <img key={name} src={FILES[name]} alt={photos[name]} width={720} height={480} />
            ))}
          </div>
        )}
        <p>{ask}</p>
        {brief && <Brief facts={brief} words={wordsIn(locale).brief} />}
      </div>
      {calls && (
        <details className="calls turn" style={at(1)}>
          <summary>
            {day.used(calls.length)} <Glyph name="forward" />
          </summary>
          <ul>
            {calls.map((call) => (
              <li key={call[0]}>{toolUse(call)}</li>
            ))}
          </ul>
        </details>
      )}
      <p className="says turn" style={at(calls ? 3 : 1.5)}>
        {say}
      </p>
      {shows && (
        <div className="turn" style={at(calls ? 4 : 2.5)}>
          {Array.isArray(shows) ? (
            <List items={shows} />
          ) : !real ? (
            <p className="s">{found === "failed" ? day.failed : day.loading}</p>
          ) : shows === "homes" ? (
            <Homes step={step} found={real} words={words} locale={locale} format={format} />
          ) : shows === "sizes" ? (
            step?.averages && <Sizes averages={step.averages} found={real} words={words} format={format} />
          ) : (
            step?.sources && <Went shows={shows} sources={step.sources} words={words} />
          )}
        </div>
      )}
      {mail && (
        <div className="turn" style={at(calls ? 4 : 2.5)}>
          {mail.homes && !real ? (
            <p className="s">{found === "failed" ? day.failed : day.loading}</p>
          ) : (
            <Mail mail={mail} homes={step?.homes} found={real} day={day} format={format} />
          )}
        </div>
      )}
      {draft && (
        <div className="letter turn" style={at(calls ? 5 : 2.5)}>
          <small>{draft.to}</small>
          <p lang={draft.lang}>{draft.text}</p>
        </div>
      )}
      {approve && allowed === undefined && <Question approve={approve} day={day} onAnswer={onAnswer} step={calls ? 6 : 3.5} />}
      {approve && allowed && (
        <>
          <div className="calls turn" style={at(1)}>
            {toolUse([approve.tool, approve.what, approve.system])}
          </div>
          <div className="made turn" style={at(3)}>
            <List items={[approve.makes]} />
          </div>
          <p className="says done turn" style={at(4)}>
            {approve.done}
          </p>
        </>
      )}
      {approve && allowed === false && <p className="says done">{day.denied}</p>}
    </div>
  );
}

/** What the AI may do only after a yes: the action, and what exactly it would make or send. */
const Question = ({ approve: { title, makes, system }, day, onAnswer, step }: { approve: Approval; day: StaffWords["day"]; onAnswer: Shared["onAnswer"]; step: number }) => (
  <div className="approval turn" style={at(step)}>
    <b>{title}</b>
    <p>
      <Glyph name={system} />
      <span>
        {makes.title} <small>{makes.note}</small>
      </span>
    </p>
    <button type="button" className="yes" onClick={() => onAnswer(true)}>
      {day.allow}
    </button>
    <button type="button" className="no" onClick={() => onAnswer(false)}>
      {day.deny}
    </button>
  </div>
);

/** A tool that was used. It opens to what was sent and what came back. */
const ToolUse = ({ what, system, calls, day }: { what: string; system: System; calls: readonly Call[]; day: StaffWords["day"] }) => (
  <details>
    <summary>
      <Glyph name={system} /> {what} <Glyph name="forward" />
    </summary>
    {calls.map((call) => (
      <Exchange key={JSON.stringify(call.sent)} call={call} day={day} />
    ))}
  </details>
);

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

interface HomesProps extends Pick<Shared, "words" | "locale" | "format"> {
  step?: Step;
  found: Found;
}
/**
 * Homes that the search found, with their floor plans. Each leads to its details on the search page, with the same search behind them. That
 * opens beside this page, as nothing else keeps how far the chat has come.
 */
function Homes({ step: { homes = [], calls } = { calls: [] }, found: { lang, plans, textures }, words, locale, format }: HomesProps) {
  const router = useRouter();
  const { names } = lang;
  const { limit: _, ...search } = (calls.find(({ sent }) => sent.name === "search_listings")?.sent.arguments ?? {}) as SearchArgs;
  return (
    <>
      <Drawing className="defs" html={textures} />
      <ul className="found">
        {homes.map(({ id, building, monthly_total, commute }: Summary) => (
          <li key={id}>
            <a href={router.buildLocation({ to: searchPath(locale), search: { ...search, home: id } }).href} target="_blank" rel="noopener">
              <Drawing className="plan" html={plans[id]} />
              <b>{names.building(building)}</b>
              <span>{format.exact(monthly_total)}</span>
              <small>{commute && words.day.away(names.stop(commute.to), format.minutes(commute.minutes))}</small>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

const List = ({ items }: { items: Item[] }) => (
  <ul className="list">
    {items.map(({ title, note, sign }) => (
      <li key={title}>
        {sign === "look" ? <i aria-hidden="true">!</i> : <Glyph name={sign ?? "yes"} />}
        <b>{title}</b> {note && <small>{note}</small>}
      </li>
    ))}
  </ul>
);

interface Row {
  key: string;
  name: string;
  value: number;
  label: string;
  note: string;
}
/** A bar for each row. The longest one fills its row. */
function Bars({ title, rows }: { title: string; rows: Row[] }) {
  const most = Math.max(...rows.map(({ value }) => value));
  return (
    <figure className="sources">
      <figcaption>{title}</figcaption>
      <ul>
        {rows.map(({ key, name, value, label, note }) => (
          <li key={key}>
            <b>{name}</b> <small>{note}</small> <strong>{label}</strong>
            <i style={{ "--share": value / most } as CSSProperties} />
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** How many of the inquiries from each source went on. */
function Went({ shows, sources, words }: { shows: "became" | "viewed"; sources: Sources["sources"]; words: StaffWords }) {
  const rows = Object.entries(sources).map(([source, { inquiries, viewings, contracts }]): Row => {
    const [asked, went] = [Number(inquiries), Number(shows === "became" ? contracts : viewings)];
    return { key: source, name: words.sources[source as Source], value: went / asked, label: `${Math.round((went / asked) * 100)}%`, note: words.day.of(went, asked) };
  });
  return <Bars title={words.day[shows]} rows={rows} />;
}

/** How big homes around one price are in each area. */
function Sizes({ averages: { monthly_between, averages }, found, words, format }: { averages: Averages; found: Found; words: StaffWords; format: Format }) {
  const [from, to] = (monthly_between ?? []).map(format.price);
  const rows = averages.map(
    ({ area, homes, size_m2 }): Row => ({ key: area, name: found.lang.names.area(area), value: size_m2, label: format.size(size_m2), note: words.day.homes(homes) }),
  );
  return <Bars title={words.day.sizes(from, to)} rows={rows} />;
}
