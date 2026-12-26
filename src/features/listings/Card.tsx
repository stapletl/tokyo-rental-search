import { memo } from "react";
import { GOOD_FIT, type Listing, type Summary } from "~/domain/engine/index.ts";
import { waysTo } from "~/features/search/results.ts";
import { useSearch, useWords } from "~/features/search/SearchContext.tsx";
import { useNo3D } from "~/features/viewer3d/viewer.ts";
import { Drawing } from "~/ui/Drawing.tsx";
import { CubeIcon, PinIcon } from "~/ui/icons.tsx";
import { type Fact, reasonsFor, tagsOf } from "./describe.ts";
import { useFloorPlan } from "./FloorPlan.tsx";

export function FitBadge({ fit }: { fit?: number }) {
  const { homes } = useWords();
  return fit === undefined ? null : <span className={`badge${fit >= GOOD_FIT ? " best" : ""}`}>{homes.fit(fit)}</span>;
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

/** What a home doesn't match, if none does and it is one of the closest. */
export function Missing({ id }: { id: string }) {
  const text = useSearch().results.missing.get(id);
  return text ? <p className="miss">{text}</p> : null;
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

/** One home in the list. */
export const Card = memo(function Card({ home, pinned }: { home: Summary; pinned: boolean }) {
  const search = useSearch();
  const listing = search.catalogue.home(home.id);
  return <CardView home={home} listing={listing} pinned={pinned} />;
});

function CardView({ home, listing, pinned }: { home: Summary; listing: Listing; pinned: boolean }) {
  const { catalogue, results, openHome, showOnMap, pin, tour, lang } = useSearch();
  const { words, names } = lang;
  const { homes, format } = words;
  const no3D = useNo3D();
  const plan = useFloorPlan(listing);
  const { id } = home;
  const building = names.building(home.building);
  const [layout, code] = homes.layout(home);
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
          <span>{names.address(home.area)}</span>
          <span>{homes.walkTo(home.walk_minutes, names.station(home.station))}</span>
        </p>
        <div className="cost">
          <p className="yen">
            {format.price(home.monthly_total)}
            <span className="wide">{homes.month.wide}</span>
            <span className="thin">{homes.month.thin}</span>
          </p>
          <FitBadge fit={home.fit} />
        </div>
        <p className="facts">
          <span>
            {layout}
            {code && <i className="code">{code}</i>}
          </span>{" "}
          <span>{format.size(home.size_m2)}</span> {/* What the list goes by, if it is the day. */}
          <span>{results.sort === "newly_listed" ? homes.listed(home.listed_on) : homes.built(home.year_built)}</span>
        </p>
        <Missing id={id} />
        <Reasons list={reasonsFor(catalogue.engine.reasonsFor(listing, results.args), waysTo(catalogue, listing, results.args), lang)} />
        <div className="foot">
          <Tags list={tagsOf(home, words)} />
          <p className="s">
            <span>{homes.toMoveIn(home.move_in_cost)}</span>
            <span>{homes.terms(home.key_money_months, home.deposit_months)}</span>
          </p>
          <div className="acts">
            {no3D ? (
              <button type="button" data-open={id} aria-label={homes.detailsOf(building)} onClick={() => openHome(id)}>
                {homes.buttons.details}
              </button>
            ) : (
              <button type="button" data-tour={id} aria-label={homes.view3dOf(building)} onClick={(e) => tour(id, undefined, e.currentTarget)}>
                <CubeIcon />
                {homes.buttons.view3d}
              </button>
            )}
            <button type="button" data-pin={id} aria-pressed={pinned} aria-label={homes.compareOf(building, pinned)} onClick={() => pin(id)}>
              {pinned ? homes.buttons.comparing : homes.buttons.compare}
            </button>
            <button type="button" className="icon" data-map={id} aria-label={homes.mapOf(building)} title={homes.buttons.map} onClick={() => showOnMap(id)}>
              <PinIcon />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
