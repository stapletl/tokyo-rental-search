import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import type { Currency } from "~/i18n/currency.ts";
import { names as english } from "~/i18n/en/index.ts";
import { type Lang, wordsIn } from "~/i18n/index.ts";
import { namesFrom } from "~/i18n/ja/index.ts";
import { type Locale, pagePath } from "~/i18n/locale.ts";
import { announce } from "~/ui/announce.ts";
import { SearchIcon } from "~/ui/icons.tsx";
import { prefersCalm } from "~/ui/motion.ts";
import { dotSize } from "../map/preview.ts";
import { EXAMPLES } from "../search/examples.ts";
import { type ChipKey, filterLabel } from "../search/filters.ts";
import type { AboutWords } from "./AboutPage.tsx";
import { FORGOTTEN, GROUND, REQUESTS, ranks } from "./found.ts";
import { LAST_STOP, type Moment, momentsOf, type Request, type Scene, type View } from "./moments.ts";
import saved from "./pictures/found.json";
import ground from "./pictures/ground.svg";
import { usePlay } from "./usePlay.ts";
import { Wish } from "./Wish.tsx";

type Words = AboutWords["search"];

const ALL = 1500;
/** What the map looks at for each request, and how many units of the ground make a pixel: on a wide screen, and on a phone. */
type Look = [x: number, y: number, scale: number];
const LOOKS: Record<Request, { wide: Look; narrow: Look }> = {
  cat: { wide: [2985, 2460, 1.94], narrow: [3200, 2400, 3.2] },
  house: { wide: [3080, 2360, 2.4], narrow: [2960, 2340, 4] },
  yokohama: { wide: [2780, 2815, 1.94], narrow: [2780, 2815, 3] },
};
/** Where the search stops on the line when an AI app asks. Our limits and our check have no part in that. */
const STOPS: Record<View, number[]> = { site: [0, 1, 2, 3, 4], apps: [0, 2, 4] };

/** The words and names without a search engine to look them up, for the few names in the requests. */
function langFor(locale: Locale, currency: Currency, { stations, areas }: Words): Lang {
  const japanese = () => namesFrom({ station: (name) => stations[name], area: (name) => areas[name], line: (name) => name });
  return { locale, currency, words: wordsIn(locale, currency), names: locale === "ja" ? japanese() : english };
}

/** A search as a table: the request in pieces, the filter for each, and the check. A line of stops runs above it into the map. */
export function Trace({ words, locale, currency }: { words: Words; locale: Locale; currency: Currency }) {
  const [scene, setScene] = useState<Scene>({ request: "cat", view: "site", checked: true });
  const { request, view, checked } = scene;
  const moments = useMemo(() => momentsOf(scene), [scene]);
  const table = useRef<HTMLUListElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const { index, playing, held, live, waiting, open } = usePlay(moments, table, map);
  const last = moments.length - 1;
  const moment = moments[index];
  /** What the table shows. Here it is done while the homes still wait for the map to be seen, but an app has to get them first. */
  const now = held && view === "site" ? moments[last] : moment;
  const done = now.name === "end";

  const lang = useMemo(() => langFor(locale, currency, words), [locale, currency, words]);
  const args = EXAMPLES[REQUESTS[request].example];
  const label = (key: ChipKey) => filterLabel(key, args, lang);
  const { page } = lang.words;
  // The first thing said is not read out, as on the search page it only repeats the page. Here it would be the first press.
  useEffect(() => announce(""), []);

  function show(change: Partial<Scene>, play: boolean) {
    const next = { ...scene, ...change };
    const all = momentsOf(next);
    setScene(next);
    open(play && !prefersCalm() ? 0 : all.length - 1, play && !prefersCalm());
    announce(saying(words, next, all[all.length - 1]));
  }
  function stopAt(stop: number) {
    const to = stop === LAST_STOP ? moments.findLastIndex((m) => m.stop === stop) : moments.findIndex((m) => m.stop === stop);
    if (to < 0) return;
    open(to);
    announce(saying(words, scene, moments[to]));
  }
  function press() {
    if (playing) return open(index);
    open(done ? 0 : index + 1, true);
    announce(saying(words, scene, moments[last]));
  }

  const count = <Count words={words} scene={scene} moment={moment} page={page} />;
  return (
    <section aria-label={words.label}>
      <div className={`trace${live ? " live" : ""}${playing ? " playing" : ""}`} data-view={view} data-moment={now.name}>
        <div className="picks">
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a row everywhere */}
          <div className="requests" role="group" aria-label={words.requests}>
            {(Object.keys(REQUESTS) as Request[]).map((name) => (
              <button key={name} type="button" className="pill" aria-pressed={name === request} onClick={() => show({ request: name, checked: true }, true)}>
                {page.examples[REQUESTS[name].example].name}
              </button>
            ))}
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a row everywhere */}
          <div className="views" role="group" aria-label={words.where}>
            {(Object.keys(STOPS) as View[]).map((name) => (
              <button key={name} type="button" aria-pressed={name === view} onClick={() => show({ view: name, checked: true }, true)}>
                {words.views[name]}
              </button>
            ))}
          </div>
        </div>

        <ol className="route">
          {STOPS[view].map((stop, i) => {
            const [where, shortWhere, what, shortWhat] = words.stops[view][i];
            const off = stop === 3 && !checked;
            const here = stop === now.stop;
            return (
              <li key={stop} data-stop={stop} className={[stop < now.stop || done ? "past" : "", here ? "now" : "", off ? "off" : ""].join(" ")}>
                <button type="button" aria-current={here ? "step" : undefined} disabled={off} onClick={() => stopAt(stop)}>
                  <small>
                    <span className="wide">{where}</span>
                    <span className="short">{shortWhere}</span>
                  </small>
                  <i aria-hidden="true" />
                  <span className="wide">{off ? words.off[0] : what}</span>
                  <span className="short">{off ? words.off[1] : shortWhat}</span>
                  {stop === LAST_STOP && count}
                </button>
              </li>
            );
          })}
        </ol>

        <ul className="wishes" ref={table}>
          {words.wishes[request].map(([text, ...keys]) => (
            <Wish
              key={text}
              text={text}
              tags={keys.map(label)}
              words={words}
              scene={scene}
              moment={now}
              forgotten={keys.includes(FORGOTTEN)}
              checks={keys.every((key) => REQUESTS[request].plain.includes(key))}
            />
          ))}
        </ul>

        <div className="say">
          <button type="button" className="go" aria-label={playing ? words.stop : words.play} onClick={press}>
            {playing ? <i /> : <SearchIcon size={24} />}
          </button>
          <p key={now.name}>{done || !(playing || waiting) ? saying(words, scene, now) : cue(words, scene, now)}</p>
          {request === "cat" && view === "site" && done && (
            <button type="button" className="pill" onClick={() => show({ checked: !checked }, false)}>
              {checked ? words.withoutCheck : words.withCheck}
            </button>
          )}
        </div>

        <div className="ground" ref={map}>
          <Ground scene={scene} moment={moment} live={live} name={lang.names.station(REQUESTS[request].station)} />
          {count}
        </div>
      </div>
      <p className="s">
        {view === "site" ? words.note : words.noteApps} {view === "apps" && <a href={pagePath("staff", locale)}>{words.next}</a>}
      </p>
    </section>
  );
}

function saying({ says }: Words, { request, view, checked }: Scene, { name }: Moment): string {
  if (name === "homes") return ranks(REQUESTS[request], LAST_STOP) ? says.fits : says.homes;
  if (view === "apps") return says.apps[name === "type" || name === "ai" ? name : "end"];
  if (request === "cat" && name === "end") return checked ? says.caught : says.missed;
  if (request === "cat" && name === "check") return says.slip;
  return says[name === "filled" ? "again" : name];
}
/** What is said while it plays. */
const cue = ({ cues }: Words, { request, view }: Scene, { name }: Moment) => (view === "apps" ? cues.apps : request === "cat" ? { ...cues.all, ...cues.cat } : cues.all)[name];

const leftAt = (request: Request, { out }: Moment) => (out ? saved[request].steps[out - 1].left : ALL);
/** Without the check, the homes that the forgotten filter would have taken out are still there. */
const isWrong = ({ checked }: Scene, { name }: Moment) => name === "end" && !checked;

/** How many homes there are, and what made it so. */
function Count({ words: { counted }, scene, moment, page }: { words: Words; scene: Scene; moment: Moment; page: Lang["words"]["page"] }) {
  const { request } = scene;
  const left = leftAt(request, moment);
  return (
    <span className="count">
      <b>{(ranks(REQUESTS[request], moment.out) ? page.goodFits : page.homes)(left)}</b>
      {isWrong(scene, moment) ? (
        <span className="wrong">{counted.wrong(left - saved[request].steps[moment.out].left)}</span>
      ) : (
        <span>{moment.out ? counted[request][moment.out - 1] : counted.all}</span>
      )}
    </span>
  );
}

/** The site's own map with a dot for each home. Each step of filters takes some away. */
function Ground({ scene, moment, live, name }: { scene: Scene; moment: Moment; live: boolean; name: string }) {
  const { steps, homes, at } = saved[scene.request];
  const { wide, narrow } = LOOKS[scene.request];
  const wrong = isWrong(scene, moment);
  const right = wrong ? steps[steps.length - 1].left : leftAt(scene.request, moment);
  return (
    <div className="plane" style={{ "--x": wide[0], "--y": wide[1], "--by": wide[2], "--narrow-x": narrow[0], "--narrow-y": narrow[1], "--narrow-by": narrow[2] } as CSSProperties}>
      <img src={ground} alt="" />
      <svg
        key={scene.request}
        viewBox={`${GROUND.left} ${GROUND.top} ${GROUND.width} ${GROUND.height}`}
        aria-hidden="true"
        style={{ "--dot": `${dotSize(right)}px` } as CSSProperties}
      >
        {/* Only what is left is in the page as it was made. The rest is there once it can play. */}
        {live && steps.map(({ gone, left }, i) => <Dots key={left} d={gone} className={moment.out > i ? "gone" : wrong ? "wrong" : ""} />)}
        <Dots d={homes} />
      </svg>
      <b
        className={`station${scene.request === "yokohama" ? " left" : ""}`}
        style={{ left: `${((at[0] - GROUND.left) / GROUND.width) * 100}%`, top: `${((at[1] - GROUND.top) / GROUND.height) * 100}%` }}
      >
        <span>{name}</span>
      </b>
    </div>
  );
}

/** Homes on the map, with a thin edge that keeps them apart from the lines under them. */
const Dots = ({ d, className }: { d: string; className?: string }) => (
  <g className={className}>
    <path className="edge" d={d} />
    <path d={d} />
  </g>
);
