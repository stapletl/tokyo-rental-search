import { memo } from "react";
import { GOOD_FIT, isDrawback, type Listing, type Reason, type Summary, sayReason } from "~/domain/engine/index.ts";
import { areaName, layoutName, yen } from "~/features/search/format.ts";
import { sayWay, type Way, waysTo } from "~/features/search/results.ts";
import { useSearch } from "~/features/search/SearchContext.tsx";
import { useNo3D } from "~/features/viewer3d/viewer.ts";
import { CubeIcon, PinIcon } from "~/ui/icons.tsx";
import { tagsOf, termsOf } from "./describe.ts";
import { Drawing, useFloorPlan } from "./FloorPlan.tsx";

export const FitBadge = ({ fit }: { fit?: number }) => (fit === undefined ? null : <span className={`badge${fit >= GOOD_FIT ? " best" : ""}`}>{fit}% fit</span>);

interface Fact {
  text: string;
  drawback?: boolean;
}
export function Reasons({ list }: { list: Fact[] }) {
  if (!list.length) return null;
  return (
    <ul className="because">
      {list.map(({ text, drawback }) => (
        <li key={text} className={drawback ? "meh" : undefined}>
          {text}
        </li>
      ))}
    </ul>
  );
}

export function Tags({ list }: { list: string[] }) {
  if (!list.length) return null;
  return (
    <div className="tags">
      {list.map((tag) => (
        <span key={tag}>{tag}</span>
      ))}
    </div>
  );
}

/** The engine's reasons and the ways to get about, less what is said elsewhere on the card. */
export function reasonsFor(reasons: Reason[], ways: Way[], why?: string): Fact[] {
  const facts = (list: Reason[]) => list.map((r): Fact => ({ text: sayReason(r), drawback: isDrawback(r) }));
  const routes = (list: Way[]) => list.map((w): Fact => ({ text: sayWay(w) }));
  if (!why) return [...facts(reasons.filter((r) => r.kind !== "commute")), ...routes(ways)];
  // The model's own reason leads. Next to it stand only the drawbacks, and times it did not mention.
  const mentions = ({ minutes }: Way) => new RegExp(`(?<!\\d)${minutes}(?:[ -]?min| ?分)`).test(why);
  return [...facts(reasons.filter(isDrawback)), ...routes(ways.filter((w) => !mentions(w)))];
}

/** One home in the list. `why` is the model's reason, if it picked this one. */
export const Card = memo(function Card({ home, why, pinned }: { home: Summary; why?: string; pinned: boolean }) {
  const search = useSearch();
  const listing = search.catalogue.home(home.id);
  return <CardView home={home} listing={listing} why={why} pinned={pinned} />;
});

function CardView({ home, listing, why, pinned }: { home: Summary; listing: Listing; why?: string; pinned: boolean }) {
  const { catalogue, results, openHome, showOnMap, pin, tour } = useSearch();
  const no3D = useNo3D();
  const plan = useFloorPlan(listing);
  const { id, building } = home;
  const [layout, code] = layoutName(home).split(/(?= \()/);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the name inside is a button that does the same
    <article
      data-home={id}
      onClick={(e) => {
        if (!(e.target as Element).closest("button") && getSelection()?.isCollapsed) openHome(id);
      }}
    >
      <Drawing className="shot" html={plan} />
      <div className="body">
        <h3>
          <button type="button" className="name" data-open={id} onClick={() => openHome(id)}>
            {building}
          </button>
        </h3>
        <p className="addr">
          <span>{areaName(home.area)}</span>
          <span>
            {home.walk_minutes} min walk to {home.station}
          </span>
        </p>
        <div className="cost">
          <p className="yen">
            {yen(home.monthly_total)}
            <span className="wide"> a month</span>
            <span className="thin">/mo</span>
          </p>
          <FitBadge fit={home.fit} />
        </div>
        <p className="facts">
          <span>
            {layout}
            <i className="code">{code}</i>
          </span>{" "}
          <span>{home.size_m2} m²</span> <span>Built {home.year_built}</span>
        </p>
        {why && <p className="why">{why}</p>}
        <Reasons list={reasonsFor(catalogue.engine.reasonsFor(listing, results.args), waysTo(catalogue, listing, results.args), why)} />
        <div className="foot">
          <Tags list={tagsOf(home)} />
          <p className="s">
            <span>{yen(home.move_in_cost)} to move in</span>
            <span>{termsOf(home)}</span>
          </p>
          <div className="acts">
            {no3D ? (
              <button type="button" data-open={id} aria-label={`Details of ${building}`} onClick={() => openHome(id)}>
                Details
              </button>
            ) : (
              <button type="button" data-tour={id} aria-label={`3D view of ${building}`} onClick={(e) => tour(id, undefined, e.currentTarget)}>
                <CubeIcon />
                3D view
              </button>
            )}
            <button type="button" data-pin={id} aria-pressed={pinned} aria-label={`${pinned ? "Comparing" : "Compare"} ${building}`} onClick={() => pin(id)}>
              {pinned ? "Comparing" : "Compare"}
            </button>
            <button type="button" className="icon" data-map={id} aria-label={`Show ${building} on the map`} title="Show on the map" onClick={() => showOnMap(id)}>
              <PinIcon />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
