import { type FormEvent, type RefObject, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { Chips, FiltersButton, SortMenu } from "~/features/search/Controls.tsx";
import { activeFilters, type ChipKey, without, withoutPlace } from "~/features/search/filters.ts";
import { layoutName, plural, yen } from "~/features/search/format.ts";
import { MapReply } from "~/features/search/Reply.tsx";
import { type Results, sayWay, waysTo } from "~/features/search/results.ts";
import { useSearch } from "~/features/search/SearchContext.tsx";
import { useCloseOnBack } from "~/ui/backButton.ts";
import { CloseIcon, ExpandIcon, FitIcon, MapCrossIcon, MinusIcon, PencilIcon, PlusIcon, SearchIcon } from "~/ui/icons.tsx";
import { isTouch } from "~/ui/motion.ts";
import { toast } from "~/ui/toast.ts";
import type { MapControls, MapHandle, Places } from "./handle.ts";
import { MapPreview } from "./MapPreview.tsx";

// The server never draws the map, so its code is left out of the Worker.
const loadMap = () => (import.meta.env.SSR ? Promise.reject(new Error("no map on the server")) : import("./map.js"));

const esc = (text: unknown) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A home in the strip under the full-screen map. The map writes this itself, so it is HTML and not a component. */
function miniCard(catalogue: Catalogue, { args, fitOf }: Results, home: Listing) {
  const fit = fitOf(home);
  const [first] = waysTo(catalogue, home, args);
  const way = first ? sayWay(first, true) : home.building;
  return `<button type="button" class="mini" data-home="${home.id}">${catalogue.drawing(home)}<div><b>${yen(catalogue.engine.monthly(home))}${fit === undefined ? "" : ` <em>${fit}% fit</em>`}</b>${layoutName(home)}, ${home.size_m2} m²<span>${home.walk_minutes} min walk to ${esc(home.station)}</span><span>${esc(way)}</span></div></button>`;
}

const placesOf = ({ args, order, dest, map, loosen }: Results, pinned: string[]): Places => ({
  args,
  hits: order,
  dest,
  picks: map.stars.map((id) => ({ id })),
  pinned,
  noun: map.noun,
  total: map.total,
  best: map.starLabel,
  loosen: loosen.map(({ key, label, homes }) => [key, label, homes]),
});

/** Asks the model from the full-screen map. After a failed search the request comes back into the field. */
function MapFinder({ onClose }: { onClose(): void }) {
  const { state, ask } = useSearch();
  const [text, setText] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const waited = useRef(false);
  useEffect(() => {
    if (waited.current && !state.waiting && state.notice) setText(state.question);
    waited.current = state.waiting;
  }, [state.waiting, state.notice, state.question]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const question = text.trim();
    if (!question) return field.current?.focus();
    field.current?.blur();
    setText("");
    ask(question);
  }
  return (
    <form id="m-ask" onSubmit={submit}>
      <button type="button" id="m-close" aria-label="Close the map" onClick={onClose}>
        <CloseIcon size={20} />
      </button>
      <input
        id="mq"
        ref={field}
        aria-label="Describe a home"
        placeholder="Describe a home"
        maxLength={600}
        autoComplete="off"
        enterKeyHint="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" id="m-go" aria-label="Search" aria-disabled={state.waiting}>
        <SearchIcon size={20} />
      </button>
    </form>
  );
}

/** Everything with an `m-` id below is filled in, shown and moved by map.js. React only puts it there. */
export function MapPanel({ map, onFull }: { map: RefObject<MapControls | null>; onFull(on: boolean): void }) {
  const search = useSearch();
  const { catalogue, results, state } = search;
  const root = useRef<HTMLElement>(null);
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [full, setFull] = useState(false);
  const [preview, setPreview] = useState(false);
  const [opening, setOpening] = useState(false);
  const latest = useRef({ ...search, onFull });
  latest.current = { ...search, onFull };
  /** Which of the page's requests to move the map it has followed. */
  const moved = useRef(0);

  const starting = useRef<Promise<MapHandle> | null>(null);
  /** Loads the map the first time, with the homes of now on it. */
  const start = useCallback(() => {
    const now = () => latest.current;
    const elsewhere = () => withoutPlace(now().state.args);
    async function make() {
      const { createMap } = await loadMap();
      const { engine, region, listings, options } = catalogue;
      const made = (await createMap(root.current as HTMLElement, {
        data: { ...region, listings },
        engine,
        opt: options,
        esc,
        yen,
        plural,
        mini: (home: Listing) => miniCard(catalogue, now().results, home),
        placeless: withoutPlace,
        on: {
          open: (id: string) => now().openHome(id),
          // The map already shows the place that was chosen on it, so it does not move.
          area: (map_area: [number, number, number, number]) => now().dispatch({ type: "filter", args: { ...elsewhere(), map_area }, still: true, scroll: true }),
          shape: (map_shape: [number, number][]) => now().dispatch({ type: "filter", args: { ...elsewhere(), map_shape }, still: true }),
          clear: () => now().dispatch({ type: "filter", args: elsewhere(), still: true }),
          commute: (commute_to: string) => now().dispatch({ type: "filter", args: { ...now().state.args, commute_to }, still: true }),
          station: (name: string) => now().filter({ ...elsewhere(), stations: [name] }),
          drop: (key: string) => now().filter(without(now().state.args, key as ChipKey)),
          chooseStation: () => now().openFilters("commute_to"),
          full: (on: boolean) => {
            setFull(on);
            now().onFull(on);
          },
        },
      })) as MapHandle;
      made.update(placesOf(now().results, now().state.pinned), true, false);
      moved.current = now().state.moves;
      setHandle(made);
      return made;
    }
    starting.current ??= make().catch((error) => {
      console.error("The map didn't load", error);
      // Without a graphics card it never will. After a failed download it may.
      if (!error.unable) starting.current = null;
      throw error;
    });
    return starting.current;
  }, [catalogue]);

  /** Does something with the map as soon as it is there, and says so if it never will be. */
  const withMap = useCallback(
    async (act: (map: MapHandle) => void) => {
      setOpening(true);
      try {
        act(await start());
      } catch (error) {
        toast((error as { unable?: boolean }).unable ? "This browser can't draw the map." : "The map didn't load. Check your connection and try again.");
      } finally {
        setOpening(false);
      }
    },
    [start],
  );
  const openFull = () => withMap((map) => map.setFull(true));

  useImperativeHandle(
    map,
    () => ({
      show: (id) => withMap((made) => made.show(id)),
      setFull: (on) => withMap((made) => made.setFull(on)),
      isFull: () => handle?.isFull() ?? false,
      view: () => handle?.view() ?? null,
      hover: (id) => handle?.hover(id),
    }),
    [handle, withMap],
  );

  // On a phone the page only has room for a preview. A still picture does for that, and the map loads when it is opened.
  useEffect(() => {
    if (isTouch()) return setPreview(true);
    start().catch((error) => {
      const hint = root.current?.querySelector<HTMLElement>("#m-hint");
      if (!hint) return;
      hint.hidden = false;
      hint.textContent = `${error.unable ? "This browser can't draw the map." : "The map didn't load. Reload the page to try again."} The list and filters work as usual.`;
      root.current?.classList.add("nomap");
    });
  }, [start]);

  useEffect(() => {
    if (!handle) return;
    handle.update(placesOf(results, state.pinned), moved.current !== state.moves, state.stay);
    moved.current = state.moves;
  }, [handle, results, state.pinned, state.moves, state.stay]);

  const close = () => handle?.setFull(false);
  useCloseOnBack(full, close);

  return (
    <section id="map" ref={root} aria-label="Map of matching homes">
      <a className="skip" href="#how">
        Skip the map
      </a>
      <div id="m-map" />
      {preview && !handle && <MapPreview catalogue={catalogue} homes={results.order} stars={results.map.stars} />}
      <button type="button" className="m-tap" id="m-tap" aria-label="Open the map" aria-busy={opening} onClick={openFull} />
      <div className="m-top">
        <MapFinder onClose={close} />
        <div className="m-row row">
          <FiltersButton />
          <SortMenu />
          <Chips id="m-chips" className="chips" keys={activeFilters(state.args)} most={7} fallback=".m-row [data-filters]" />
        </div>
        <MapReply />
      </div>
      <div id="m-mid">
        <button type="button" id="m-here" hidden />
        <button type="button" id="m-clear" hidden>
          <MapCrossIcon />
          Clear area
        </button>
        <p id="m-hint" hidden />
      </div>
      <div className="m-tools">
        <button type="button" id="m-open" aria-label="Full screen map" title="Full screen" onClick={openFull}>
          <ExpandIcon />
        </button>
        <button type="button" id="m-in" aria-label="Zoom in" title="Zoom in">
          <PlusIcon />
        </button>
        <button type="button" id="m-out" aria-label="Zoom out" title="Zoom out">
          <MinusIcon />
        </button>
        <button type="button" id="m-fit" aria-label="Show all matching homes" title="Show all matching homes">
          <FitIcon />
        </button>
        <button type="button" id="m-draw" aria-label="Draw an area" title="Draw an area" aria-pressed="false">
          <PencilIcon />
        </button>
      </div>
      <div className="m-left">
        <select id="m-shade" aria-label="Shade the map by">
          <option value="none">Shading: off</option>
          <option value="travel">Shading: travel time</option>
          <option value="price">Shading: price per m²</option>
        </select>
        <div id="m-key" hidden />
      </div>
      <div id="m-strip" hidden>
        <button type="button" id="m-x" aria-label="Close this home">
          <MapCrossIcon />
        </button>
        <p id="m-count" />
        <div id="m-cards" />
      </div>
      <div className="m-foot">
        <p id="m-star" hidden />
        <p id="m-scale" aria-hidden="true">
          <i />
          <span />
        </p>
      </div>
      <p className="m-credit">
        <a href="https://github.com/gsi-cyberjapan/experimental_rdcl">GSI Japan</a>, MLIT, station_database
      </p>
    </section>
  );
}
