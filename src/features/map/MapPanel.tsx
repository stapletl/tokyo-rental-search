import { type ChangeEvent, type FormEvent, type MouseEvent, type RefObject, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { layoutName } from "~/features/listings/describe.ts";
import { Chips, FiltersButton, SortMenu } from "~/features/search/Controls.tsx";
import { activeFilters, type ChipKey, without, withoutPlace } from "~/features/search/filters.ts";
import { Reply } from "~/features/search/Reply.tsx";
import { type Results, waysTo } from "~/features/search/results.ts";
import { useSearch, useWords } from "~/features/search/SearchContext.tsx";
import type { Lang } from "~/i18n/index.ts";
import { useCloseOnBack } from "~/ui/backButton.ts";
import { showHeld } from "~/ui/early.ts";
import { CloseIcon, ExpandIcon, FitIcon, MapCrossIcon, MinusIcon, PencilIcon, PlusIcon, SearchIcon } from "~/ui/icons.tsx";
import { isTouch } from "~/ui/motion.ts";
import { toast } from "~/ui/toast.ts";
import type { MapControls, MapHandle, Places } from "./handle.ts";
import { MapPreview } from "./MapPreview.tsx";

// The server never draws the map, so its code is left out of the Worker.
const loadMap = () => (import.meta.env.SSR ? Promise.reject(new Error("no map on the server")) : import("./map.js"));

const esc = (text: unknown) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A home in the strip under the full-screen map. The map writes this itself, so it is HTML and not a component. */
function miniCard(catalogue: Catalogue, { args, fitOf, missing }: Results, home: Listing, lang: Lang) {
  const { words, names } = lang;
  const { homes, format } = words;
  const fit = fitOf(home);
  const [first] = waysTo(catalogue, home, args);
  const way = missing.get(home.id) ?? (first ? homes.way(first, names, true) : names.building(home.building));
  return `<button type="button" class="mini" data-home="${home.id}">${catalogue.drawing(home, lang)}<div><b>${format.price(catalogue.engine.monthly(home))}${fit === undefined ? "" : ` <em>${homes.fit(fit)}</em>`}</b>${homes.layoutAndSize(layoutName(home, words), home.size_m2)}<span>${esc(homes.walkTo(home.walk_minutes, names.station(home.station)))}</span><span>${esc(way)}</span></div></button>`;
}

const placesOf = ({ args, order, dest, map, loosen, passed }: Results, pinned: string[]): Places => ({
  args,
  hits: order,
  dest,
  picks: map.stars.map((id) => ({ id })),
  pinned,
  none: !passed,
  allGood: map.allGood,
  total: map.total,
  best: map.starLabel,
  loosen: loosen.map(({ key, label, homes }) => [key, label, homes]),
});

/** Asks the model from the full-screen map. After a failed search the request comes back into the field. */
function MapFinder({ onClose }: { onClose(): void }) {
  const { state, ask } = useSearch();
  const { map: words } = useWords();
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
      <button type="button" id="m-close" aria-label={words.close} onClick={onClose}>
        <CloseIcon size={20} />
      </button>
      <input
        id="mq"
        ref={field}
        aria-label={words.ask}
        placeholder={words.ask}
        maxLength={600}
        autoComplete="off"
        enterKeyHint="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" id="m-go" aria-label={words.search} aria-disabled={state.waiting}>
        <SearchIcon size={20} />
      </button>
    </form>
  );
}

/** Everything with an `m-` id below is filled in, shown and moved by map.js. React only puts it there. */
export function MapPanel({ map, onFull }: { map: RefObject<MapControls | null>; onFull(on: boolean): void }) {
  const search = useSearch();
  const { catalogue, results, state, lang } = search;
  const { map: words } = lang.words;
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
  /** Whether the map answers its own buttons by now. */
  const there = useRef(false);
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
        lang: now().lang,
        mini: (home: Listing) => miniCard(catalogue, now().results, home, now().lang),
        placeless: withoutPlace,
        on: {
          open: (id: string) => now().openHome(id),
          // The map already shows the place that was chosen on it, so it does not move.
          area: (map_area: [number, number, number, number]) => now().dispatch({ type: "place", args: { ...elsewhere(), map_area }, scroll: true }),
          shape: (map_shape: [number, number][]) => now().dispatch({ type: "place", args: { ...elsewhere(), map_shape } }),
          clear: () => now().dispatch({ type: "place", args: elsewhere() }),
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
      there.current = true;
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
        toast((error as { unable?: boolean }).unable ? words.unable : words.failed);
      } finally {
        setOpening(false);
      }
    },
    [start, words],
  );
  const openFull = () => withMap((map) => map.setFull(true));

  /**
   * What was pressed or chosen before the map was there, the last of it only. The buttons take `onClickCapture`, because with `onClick`
   * React sets their `onclick` to nothing whenever it draws them again, and that is where map.js listens.
   */
  const early = useRef<{ act(): void; calm(): void } | null>(null);
  function hold(control: Animatable, act: () => void) {
    if (there.current) return;
    early.current?.calm();
    const held = { act, calm: showHeld(control) };
    early.current = held;
    withMap(() => early.current === held && act()).finally(held.calm);
  }
  const pressEarly = ({ currentTarget: button }: MouseEvent<HTMLButtonElement>) => hold(button, () => button.click());
  const chooseEarly = ({ currentTarget: menu }: ChangeEvent<HTMLSelectElement>) => {
    const { value } = menu;
    hold(menu, () => {
      menu.value = value;
      menu.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };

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
      hint.textContent = `${error.unable ? words.unable : words.reload} ${words.restWorks}`;
      root.current?.classList.add("nomap");
    });
  }, [start, words]);

  useEffect(() => {
    if (!handle) return;
    handle.update(placesOf(results, state.pinned), moved.current !== state.moves, state.stay);
    moved.current = state.moves;
  }, [handle, results, state.pinned, state.moves, state.stay]);

  useEffect(() => handle?.say(lang), [handle, lang]);

  const close = () => handle?.setFull(false);
  useCloseOnBack(full, close);

  return (
    <section id="map" ref={root} aria-label={words.label}>
      <a className="skip" href="#how">
        {words.skip}
      </a>
      <div id="m-map" />
      {preview && !handle && <MapPreview catalogue={catalogue} homes={results.order} stars={results.map.stars} />}
      <button type="button" className="m-tap" id="m-tap" aria-label={words.open} data-open={words.open} data-opening={words.opening} aria-busy={opening} onClick={openFull} />
      <div className="m-top">
        <MapFinder onClose={close} />
        <div className="m-row row">
          <FiltersButton />
          <SortMenu />
          <Chips id="m-chips" className="chips" keys={activeFilters(state.args)} most={7} fallback=".m-row [data-filters]" />
        </div>
        <Reply onMap />
      </div>
      <div id="m-mid">
        <button type="button" id="m-here" hidden />
        <button type="button" id="m-clear" hidden>
          <MapCrossIcon />
          {words.clearArea}
        </button>
        <p id="m-hint" hidden />
      </div>
      <div className="m-tools">
        <button type="button" id="m-open" aria-label={words.fullScreenMap} title={words.fullScreen} onClick={openFull}>
          <ExpandIcon />
        </button>
        <button type="button" id="m-in" aria-label={words.zoomIn} title={words.zoomIn} onClickCapture={pressEarly}>
          <PlusIcon />
        </button>
        <button type="button" id="m-out" aria-label={words.zoomOut} title={words.zoomOut} onClickCapture={pressEarly}>
          <MinusIcon />
        </button>
        <button type="button" id="m-fit" aria-label={words.fit} title={words.fit} onClickCapture={pressEarly}>
          <FitIcon />
        </button>
        <button type="button" id="m-draw" aria-label={words.draw} title={words.draw} aria-pressed="false" onClickCapture={pressEarly}>
          <PencilIcon />
        </button>
      </div>
      <div className="m-left">
        <select id="m-shade" aria-label={words.shadeBy} onChange={chooseEarly}>
          <option value="none">{words.shades.none}</option>
          <option value="travel">{words.shades.travel}</option>
          <option value="price">{words.shades.price}</option>
        </select>
        <div id="m-key" hidden />
      </div>
      <div id="m-strip" hidden>
        <button type="button" id="m-x" aria-label={words.closeHome}>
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
        <a href="https://github.com/gsi-cyberjapan/experimental_rdcl">{words.credit[0]}</a>
        {words.credit[1]}
      </p>
    </section>
  );
}
