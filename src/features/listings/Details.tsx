import { Fragment, type ReactNode, useLayoutEffect, useRef } from "react";
import { type FitPart, isAgainst, type Legs, type Listing, type MoveIn, sayReason } from "~/domain/engine/index.ts";
import { featureName, wishName } from "~/features/search/filters.ts";
import { areaName, capital, duration, layoutName, longDate, stationName, yen } from "~/features/search/format.ts";
import { placeName, waysTo } from "~/features/search/results.ts";
import { useSearch } from "~/features/search/SearchContext.tsx";
import { Dialog } from "~/ui/Dialog.tsx";
import { FitBadge, Reasons, reasonsFor, Tags } from "./Card.tsx";
import { furnitureNote, hasFeature, isHouse, layoutMeaning, MOVE_IN, tagsOf } from "./describe.ts";
import { Gallery } from "./Gallery.tsx";

type Row = [name: string, value: ReactNode, note?: string];
const Facts = ({ rows }: { rows: Row[] }) => (
  <dl>
    {rows.map(([name, value, note]) => (
      <Fragment key={name}>
        <dt>
          {name}
          {note && <small>{note}</small>}
        </dt>
        <dd>{value}</dd>
      </Fragment>
    ))}
  </dl>
);

/** What a fit score is made of, the heaviest part first. */
function WhyFit({ fit, parts }: { fit?: number; parts: FitPart[] }) {
  if (!parts.length) return null;
  const sorted = [...parts].sort((a, b) => b[2] - a[2]);
  const heaviest = sorted[0][2];
  const most = heaviest > sorted[sorted.length - 1][2] ? sorted.filter((p) => p[2] === heaviest).map((p) => wishName(p[0])) : [];
  const relative = sorted.filter(([k]) => k === "cheap" || k === "spacious").map(([k]) => wishName(k));
  return (
    <>
      <h4>Why {fit}% fit</h4>
      <dl className="parts">
        {sorted.map(([wish, score]) => (
          <Fragment key={wish}>
            <dt>{wishName(wish)}</dt>
            <i style={{ "--v": score.toFixed(1) } as React.CSSProperties} />
            <dd>{Math.round(score)} of 10</dd>
          </Fragment>
        ))}
      </dl>
      <p className="s">
        Scored only on what is chosen under “What matters most?”. Filters such as price don't count, and one weak point pulls the total down.
        {most.length > 0 && ` ${most.join(" and ")} ${most.length > 1 ? "count" : "counts"} most here.`}
        {relative.length > 0 && ` ${relative.join(" and ")} ${relative.length > 1 ? "are" : "is"} judged against the other matches.`}
      </p>
    </>
  );
}

function GettingThere({ home }: { home: Listing }) {
  const { catalogue, results } = useSearch();
  const { commute_to: dest, near } = results.args;
  if (!dest && !near) return null;
  const legs = ({ walk, bike }: Legs): Row[] => [
    ["On foot", duration(walk)],
    ["By bike", duration(bike)],
  ];
  const trip = dest ? catalogue.engine.trip(home, dest) : undefined;
  return (
    <>
      {dest && trip && (
        <>
          <h4>Getting to {stationName(dest)}</h4>
          <Facts rows={[...(trip.train ? [["By train", duration(trip.train), "Door to station, waiting included"] as Row] : []), ...legs(trip)]} />
        </>
      )}
      {near && (
        <>
          <h4>Getting to {placeName(near)}</h4>
          <Facts rows={legs(catalogue.engine.legs(home, near))} />
        </>
      )}
      <p className="s">All times are estimates.</p>
    </>
  );
}

const MoveInCost = ({ total, parts }: MoveIn) => (
  <>
    <h4>Move-in cost</h4>
    <dl>
      {(Object.entries(parts) as [keyof MoveIn["parts"], number][]).map(([part, amount]) => (
        <Fragment key={part}>
          <dt>
            {MOVE_IN[part][0]}
            <small>{MOVE_IN[part][1]}</small>
          </dt>
          <dd>{yen(amount)}</dd>
        </Fragment>
      ))}
      <dt className="tot">Total</dt>
      <dd className="tot">{yen(total)}</dd>
    </dl>
  </>
);

function Home({ id }: { id: string }) {
  const { catalogue, state, results, pin, showOnMap } = useSearch();
  const { engine } = catalogue;
  const { args } = results;
  const home = catalogue.home(id);
  const facts = engine.get({ id });
  const summary = engine.summary(home, args.commute_to, args, results.fitOf(home));
  const why = results.picks.find((p) => p.id === id)?.why;
  const pinned = state.pinned.includes(id);
  const house = isHouse(home.home_type);
  const others = home.features.filter((f) => f !== "elevator" && f !== "separate bath and toilet").map(featureName);
  // Good things first, whatever they are.
  const nearby = engine.around(home, args).sort((a, b) => Number(isAgainst(a)) - Number(isAgainst(b)));

  return (
    <article data-home={id}>
      <Gallery home={home} note={furnitureNote(home)} />
      <div className="body">
        <p className="addr" style={{ marginTop: 0 }}>
          {areaName(home.ward)}, {home.walk_minutes} min walk to <span>{home.station}</span>
        </p>
        <div className="cost">
          <p className="yen">
            {yen(facts.monthly_total)}
            <span> a month</span>
          </p>
          <FitBadge fit={summary.fit} />
        </div>
        <p className="facts">
          <span>{layoutName(home)}</span> <span>{home.size_m2} m²</span> {home.floors_inside > 1 && <span>{home.floors_inside} floors</span>} <span>Built {home.year_built}</span>
        </p>
        <p className="s" style={{ marginTop: -4 }}>
          {layoutMeaning(home.layout)}.<br />
          Rent {yen(home.rent)} plus {yen(home.management_fee)} management fee.
        </p>
        {why && <p className="why">{why}</p>}
        <Reasons list={reasonsFor(engine.reasonsFor(home, args), waysTo(catalogue, home, args))} />
        <Tags list={tagsOf(summary, true)} />
        <WhyFit fit={summary.fit} parts={results.partsOf(home)} />
        <h4>The home</h4>
        <Facts
          rows={[
            ...(house
              ? [["Floors", home.floors_in_building] as Row]
              : [["Floor", `${home.floor} of ${home.floors_in_building}`] as Row, ["Elevator", hasFeature(home, "elevator") ? "Yes" : "No"] as Row]),
            ["Bath and toilet", hasFeature(home, "separate bath and toilet") ? "Separate" : "In the same room"],
            ["Available from", longDate(home.available_from)],
          ]}
        />
        <GettingThere home={home} />
        <MoveInCost {...facts.move_in} />
        <h4>What's nearby</h4>
        <ul className="because">
          {nearby.map(sayReason).map((text) => (
            <li className="meh" key={text}>
              {text}
            </li>
          ))}
        </ul>
        <h4>Also good to know</h4>
        <p className="facts">
          {capital(facts.home_type)}. {others.length > 0 && `${capital(others.join(", "))}. `}
          {facts.lines.length === 1 ? "One line" : `${facts.lines.length} lines`} at {home.station}: {facts.lines.join(", ")}.
        </p>
        <p className="s">Sample home {id}.</p>
        <div className="acts">
          <button type="button" data-pin={id} aria-pressed={pinned} aria-label={`${pinned ? "Comparing" : "Compare"} ${home.building}`} onClick={() => pin(id)}>
            {pinned ? "Comparing" : "Compare"}
          </button>
          <button type="button" data-map={id} aria-label={`Show ${home.building} on the map`} title="Show on the map" onClick={() => showOnMap(id)}>
            Show on the map
          </button>
        </div>
      </div>
    </article>
  );
}

/** One home in full, over the list or the map. */
export function DetailsDialog({ id, onClose }: { id: string | null; onClose(): void }) {
  const { catalogue } = useSearch();
  const body = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);
  useLayoutEffect(() => {
    body.current?.scrollTo(0, 0);
    // After it closes, the keyboard goes back to the home it was about, if it has nowhere else to be.
    const was = last.current;
    last.current = id;
    if (!id && was)
      setTimeout(() => {
        if (document.activeElement === document.body) document.querySelector<HTMLElement>(`#list [data-open="${was}"]`)?.focus({ preventScroll: true });
      });
  }, [id]);
  return (
    <Dialog id="sheet" title={id ? catalogue.home(id).building : ""} open={id !== null} onClose={onClose}>
      <div className="scroll" id="s-body" ref={body}>
        {id && <Home key={id} id={id} />}
      </div>
    </Dialog>
  );
}
