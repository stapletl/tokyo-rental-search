import { Fragment, useRef } from "react";
import { Tray } from "~/features/compare/Tray.tsx";
import { count } from "~/features/search/format.ts";
import { Loosen } from "~/features/search/Loosen.tsx";
import { useSearch } from "~/features/search/SearchContext.tsx";
import { useFocusNewHome } from "~/features/search/useKeptFocus.ts";
import { preloadViewer } from "~/features/viewer3d/viewer.ts";
import { Card } from "./Card.tsx";

const PAGE = 12;

export function HomeList({ onHover }: { onHover(id: string | null): void }) {
  const { state, results, dispatch } = useSearch();
  const { parts, order, shown, weaker, picks } = results;
  const list = useRef<HTMLDivElement>(null);
  const focusHome = useFocusNewHome(list);
  const { limit, pinned } = state;
  const trayAfter = parts.some((p) => p.homes.some((h) => h.id === pinned.at(-1))) ? pinned.at(-1) : undefined;

  const everything = weaker && (
    <p id="every" className={weaker.onTop ? "up" : undefined}>
      <span>{weaker.onTop && `Sorting the ${weaker.listed}.`}</span>
      <button
        type="button"
        className="link"
        onClick={() => {
          focusHome(weaker.onTop ? 0 : shown);
          dispatch({ type: "everything", more: !weaker.onTop });
        }}
      >
        {weaker.onTop ? `Sort all ${count(results.passed)} matches` : `Show ${count(weaker.hidden)} more that fit less well`}
      </button>
    </p>
  );

  return (
    <div className="homes">
      <Loosen />
      {weaker?.onTop && everything}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: marks the home on the map, and fetches the 3D code early */}
      <div
        id="list"
        ref={list}
        onMouseOver={(e) => onHover((e.target as Element).closest<HTMLElement>("[data-home]")?.dataset.home ?? null)}
        onMouseLeave={() => onHover(null)}
        onPointerOver={preloadViewer}
        onTouchStart={preloadViewer}
        onFocus={preloadViewer}
      >
        {parts.map(({ title, note, homes }) => (
          <Fragment key={title ?? "homes"}>
            {title && (
              <h3 className="part">
                {title}
                {note && (
                  <>
                    {" "}
                    <span>{note}</span>
                  </>
                )}
              </h3>
            )}
            <div className="set">
              {homes.map((home) => (
                <Fragment key={home.id}>
                  <Card home={home} why={picks.find((p) => p.id === home.id)?.why} pinned={pinned.includes(home.id)} />
                  {trayAfter === home.id && <Tray />}
                </Fragment>
              ))}
            </div>
          </Fragment>
        ))}
      </div>
      {order.length > limit && (
        <button
          type="button"
          className="plain"
          id="more"
          onClick={() => {
            focusHome(shown);
            dispatch({ type: "more" });
          }}
        >
          Show {Math.min(PAGE, order.length - limit)} more ({count(order.length - limit)} left)
        </button>
      )}
      {!weaker?.onTop && everything}
      {!trayAfter && <Tray />}
    </div>
  );
}
