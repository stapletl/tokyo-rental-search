import { Fragment, type ReactNode, useLayoutEffect, useRef } from "react";
import { type FitPart, isAgainst, type Legs, type Listing, type MoveIn } from "~/domain/engine/index.ts";
import { wishName } from "~/features/search/filters.ts";
import { waysTo } from "~/features/search/results.ts";
import { useSearch, useWords } from "~/features/search/SearchContext.tsx";
import { Dialog } from "~/ui/Dialog.tsx";
import { PinIcon } from "~/ui/icons.tsx";
import { FitBadge, Missing, Reasons, Tags } from "./Card.tsx";
import { furnitureNote, hasFeature, isHouse, layoutName, reasonsFor, tagsOf } from "./describe.ts";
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
  const { lang } = useSearch();
  const { homes } = lang.words;
  if (!parts.length || fit === undefined) return null;
  const sorted = [...parts].sort((a, b) => b[2] - a[2]);
  const heaviest = sorted[0][2];
  const most = heaviest > sorted[sorted.length - 1][2] ? sorted.filter((p) => p[2] === heaviest).map((p) => wishName(p[0], lang)) : [];
  const relative = sorted.filter(([k]) => k === "cheap" || k === "spacious").map(([k]) => wishName(k, lang));
  return (
    <>
      <h4>{homes.whyFit(fit)}</h4>
      <dl className="parts">
        {sorted.map(([wish, score]) => (
          <Fragment key={wish}>
            <dt>{wishName(wish, lang)}</dt>
            <i style={{ "--v": score.toFixed(1) } as React.CSSProperties} />
            <dd>{homes.ofTen(Math.round(score))}</dd>
          </Fragment>
        ))}
      </dl>
      <p className="s">{homes.fitNote(most, relative)}</p>
    </>
  );
}

function GettingThere({ home }: { home: Listing }) {
  const { catalogue, results, lang } = useSearch();
  const { homes, format } = lang.words;
  const { duration } = format;
  const { commute_to: dest, near } = results.args;
  if (!dest && !near) return null;
  const legs = ({ walk, bike }: Legs): Row[] => [
    [homes.onFoot, duration(walk)],
    [homes.byBike, duration(bike)],
  ];
  const trip = dest ? catalogue.engine.trip(home, dest) : undefined;
  return (
    <>
      {dest && trip && (
        <>
          <h4>{homes.gettingTo(lang.names.stop(dest))}</h4>
          <Facts rows={[...(trip.train ? [[homes.byTrain, duration(trip.train), homes.byTrainNote] as Row] : []), ...legs(trip)]} />
        </>
      )}
      {near && (
        <>
          <h4>{homes.gettingTo(near.place ?? homes.point)}</h4>
          <Facts rows={legs(catalogue.engine.legs(home, near))} />
        </>
      )}
      <p className="s">{homes.estimates}</p>
    </>
  );
}

function MoveInCost({ total, parts }: MoveIn) {
  const { homes, format } = useWords();
  return (
    <>
      <h4>{homes.moveInCost}</h4>
      <dl>
        {(Object.entries(parts) as [keyof MoveIn["parts"], number][]).map(([part, amount]) => (
          <Fragment key={part}>
            <dt>
              {homes.moveIn[part][0]}
              <small>{homes.moveIn[part][1]}</small>
            </dt>
            <dd>{format.exact(amount)}</dd>
          </Fragment>
        ))}
        <dt className="tot">{homes.total}</dt>
        <dd className="tot">{format.exact(total)}</dd>
      </dl>
    </>
  );
}

function Home({ id }: { id: string }) {
  const { catalogue, results, lang } = useSearch();
  const { words, names } = lang;
  const { homes, format } = words;
  const { engine } = catalogue;
  const { args } = results;
  const home = catalogue.home(id);
  const facts = engine.get({ id });
  const summary = engine.summary(home, args.commute_to, args, results.fitOf(home));
  const [before, station, after] = homes.address(names.address(home.ward), home.walk_minutes, names.station(home.station));
  const meaning = homes.layoutMeaning(home.layout);
  const house = isHouse(home.home_type);
  const others = home.features.filter((f) => f !== "elevator" && f !== "separate bath and toilet");
  // Good things first, whatever they are.
  const nearby = engine.around(home, args).sort((a, b) => Number(isAgainst(a)) - Number(isAgainst(b)));

  return (
    <article data-home={id}>
      <Gallery home={home} note={furnitureNote(home, words)} />
      <div className="body">
        <p className="addr" style={{ marginTop: 0 }}>
          {before}
          <span>{station}</span>
          {after}
        </p>
        <div className="cost">
          <p className="yen">
            {format.price(facts.monthly_total)}
            <span>{homes.month.wide}</span>
          </p>
          <FitBadge fit={summary.fit} />
        </div>
        <p className="facts">
          <span>{layoutName(home, words)}</span> <span>{format.size(home.size_m2)}</span> {home.floors_inside > 1 && <span>{homes.floorsInside(home.floors_inside, house)}</span>}{" "}
          <span>{homes.built(home.year_built)}</span>
        </p>
        <p className="s" style={{ marginTop: -4 }}>
          {meaning}
          {meaning && <br />}
          {homes.rent(home.rent, home.management_fee)}
        </p>
        <Missing id={id} />
        <Reasons list={reasonsFor(engine.reasonsFor(home, args), waysTo(catalogue, home, args), lang)} />
        <Tags list={tagsOf(summary, words, true)} />
        <WhyFit fit={summary.fit} parts={results.partsOf(home)} />
        <h4>{homes.theHome}</h4>
        <Facts
          rows={[
            ...(house
              ? [[homes.floors, homes.floorsIn(home.floors_in_building)] as Row]
              : [[homes.floor, homes.floorOf(home.floor, home.floors_in_building)] as Row, [homes.elevator, hasFeature(home, "elevator") ? homes.yes : homes.no] as Row]),
            [homes.bath, hasFeature(home, "separate bath and toilet") ? homes.bathSeparate : homes.bathTogether],
            [homes.availableFrom, format.date(home.available_from)],
            [homes.listedOn, format.date(home.listed_on)],
          ]}
        />
        <GettingThere home={home} />
        <MoveInCost {...facts.move_in} />
        <h4>{homes.nearby}</h4>
        <ul className="because">
          {nearby
            .map((r) => homes.reason(r, names))
            .map((text) => (
              <li className="meh" key={text}>
                {text}
              </li>
            ))}
        </ul>
        <h4>{homes.goodToKnow}</h4>
        <p className="facts">
          {homes.sentences([
            homes.about[home.home_type],
            ...(others.length ? [homes.features(others)] : []),
            homes.lines(names.station(home.station), facts.lines.map(names.line)),
          ])}
        </p>
        <p className="s">{homes.sample(id)}</p>
      </div>
    </article>
  );
}

/** What can be done with the home. It stays on screen while the rest scrolls. */
function Actions({ id }: { id: string }) {
  const { catalogue, state, pin, askStaff, showOnMap, lang } = useSearch();
  const { brief, homes } = lang.words;
  const building = lang.names.building(catalogue.home(id).building);
  const pinned = state.pinned.includes(id);
  return (
    <div className="dfoot acts">
      <button type="button" className="icon" data-map={id} aria-label={homes.mapOf(building)} title={homes.buttons.map} onClick={() => showOnMap(id)}>
        <PinIcon />
      </button>
      <button type="button" data-pin={id} aria-pressed={pinned} aria-label={homes.compareOf(building, pinned)} onClick={() => pin(id)}>
        {pinned ? homes.buttons.comparing : homes.buttons.compare}
      </button>
      <button type="button" data-view={id} aria-label={brief.viewOf(building)} onClick={() => askStaff([id])}>
        {brief.view(1)}
      </button>
    </div>
  );
}

/** One home in full, over the list or the map. */
export function DetailsDialog({ id, onClose }: { id: string | null; onClose(): void }) {
  const { catalogue, lang } = useSearch();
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
    <Dialog id="sheet" title={id ? lang.names.building(catalogue.home(id).building) : ""} open={id !== null} onClose={onClose}>
      <div className="scroll" id="s-body" ref={body}>
        {id && <Home key={id} id={id} />}
      </div>
      {id && <Actions id={id} />}
    </Dialog>
  );
}
