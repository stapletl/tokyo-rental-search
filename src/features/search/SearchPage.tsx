import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { useAssistant } from "~/features/assistant/useAssistant.ts";
import { BriefDialog } from "~/features/brief/BriefDialog.tsx";
import { CompareDialog } from "~/features/compare/CompareDialog.tsx";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { DetailsDialog } from "~/features/listings/Details.tsx";
import { FloorTextures } from "~/features/listings/FloorPlan.tsx";
import { HomeList } from "~/features/listings/HomeList.tsx";
import type { MapControls } from "~/features/map/handle.ts";
import { MapButton } from "~/features/map/MapButton.tsx";
import { MapPanel } from "~/features/map/MapPanel.tsx";
import { Footer } from "~/features/site/Footer.tsx";
import { useViewerControls } from "~/features/viewer3d/useViewerControls.ts";
import { ViewerContext } from "~/features/viewer3d/ViewerContext.tsx";
import { type Lang, languageFor } from "~/i18n/index.ts";
import type { Locale } from "~/i18n/locale.ts";
import { useCurrency } from "~/i18n/useCurrency.ts";
import { announce } from "~/ui/announce.ts";
import { Early } from "~/ui/early.ts";
import { isTouch } from "~/ui/motion.ts";
import { toast } from "~/ui/toast.ts";
import { Chips, firmFilters, Wishes } from "./Controls.tsx";
import { FiltersDialog } from "./FiltersDialog.tsx";
import { activeFilters, type FieldKey } from "./filters.ts";
import { Header } from "./Header.tsx";
import { Loosen } from "./Loosen.tsx";
import { Reply } from "./Reply.tsx";
import { ResultsBar } from "./ResultsBar.tsx";
import { resultsOf } from "./results.ts";
import { type Search, SearchProvider } from "./SearchContext.tsx";
import { toList, toMap, toResults } from "./scroll.ts";
import { firstState, MAX_COMPARED, reduce } from "./state.ts";
import { usable } from "./url.ts";
import { useAddress } from "./useAddress.ts";
import { useKeptHomes } from "./useKeptHomes.ts";

/** Which window is open over the page. */
type Window = { name: "filters"; field?: FieldKey } | { name: "compare" } | null;

interface Props {
  catalogue: Catalogue;
  locale: Locale;
  /** The filters in the address, or null on the start page. */
  start: SearchArgs | null;
  /** The homes of a copied shortlist. */
  shared: string[];
  /** The home that a link opens. */
  linked?: string;
}

export function SearchPage({ catalogue, locale, start, shared, linked }: Props) {
  const { engine } = catalogue;
  const currency = useCurrency();
  const lang: Lang = useMemo(() => languageFor(locale, engine, currency), [locale, engine, currency]);
  const { page, homes, filters, format } = lang.words;
  const [state, dispatch] = useReducer(reduce, null, () => firstState(start && usable(engine, start), page.examples[0].question));
  const { args, limit, everything, pinned, hero, waiting, scroll, undo } = state;
  const results = useMemo(() => resultsOf(catalogue, { args, limit, everything }, lang), [catalogue, lang, args, limit, everything]);
  const [open, setOpen] = useState<Window>(null);
  const [details, setDetails] = useState<string | null>(null);
  /** The homes that someone wants to view, none for a question to staff. It opens over the details and the comparison. */
  const [toView, setToView] = useState<string[] | null>(null);
  const map = useRef<MapControls | null>(null);

  useAddress(engine, lang, state, dispatch);
  useKeptHomes(
    pinned,
    shared,
    (id) => !!engine.home(id),
    dispatch,
    () => setOpen({ name: "compare" }),
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: only once, when the page opens
  useEffect(() => {
    if (linked && engine.home(linked)) setDetails(linked);
  }, []);
  const assistant = useAssistant(state, dispatch, map, lang);
  const openHome = useCallback((id: string) => setDetails(id), []);
  const { tour, viewer, round } = useViewerControls(catalogue, lang, details, openHome);

  // ---- moving about the page after a change ----
  useEffect(() => {
    if (scroll && !map.current?.isFull()) (scroll.to === "list" ? toList : toResults)();
  }, [scroll]);
  const started = useRef(false);
  useEffect(() => {
    if (started.current && !hero && !map.current?.isFull()) scrollTo(0, 0);
    started.current = true;
  }, [hero]);
  /** The filters when the full-screen map was opened. If they changed there, the list starts again from the top. */
  const before = useRef<SearchArgs | null>(null);
  const onFull = (on: boolean) => {
    if (!on && before.current !== args) toList();
    before.current = on ? args : null;
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each change. New words come with another currency, and these are the same in all
  useEffect(() => {
    if (undo) return toast(filters.undo[undo.why], { label: filters.undo.button, run: () => dispatch({ type: "undo" }) });
  }, [undo]);

  const heading = [results.heading.text, results.heading.of].filter(Boolean).join(" ");
  const { sentence } = format;
  useEffect(() => announce(sentence(heading)), [heading, sentence]);

  const search: Search = {
    catalogue,
    lang,
    state,
    results,
    dispatch,
    filter: (next) => dispatch({ type: "filter", args: next }),
    ask: assistant.ask,
    stop: assistant.stop,
    pin(id) {
      const on = pinned.includes(id);
      if (!on && pinned.length >= MAX_COMPARED) return toast(homes.compare.full(MAX_COMPARED));
      dispatch({ type: "pin", id });
      const n = pinned.length + (on ? -1 : 1);
      announce(homes.compare.announce(n));
      if (n < 2 && open?.name === "compare") setOpen(null);
    },
    openHome,
    openFilters: (field) => setOpen({ name: "filters", field }),
    openCompare: () => setOpen({ name: "compare" }),
    askStaff: setToView,
    showOnMap(id) {
      setDetails(null);
      map.current?.show(id);
      // On a phone the map opens over the page.
      if (!isTouch() && !map.current?.isFull()) toMap();
    },
    tour,
  };
  const firm = firmFilters(activeFilters(args));

  return (
    <SearchProvider value={search}>
      <ViewerContext.Provider value={useMemo(() => ({ viewer, round }), [viewer, round])}>
        <div className={`page${hero ? "" : " slim"}${waiting ? " waiting" : ""}`}>
          <a className="skip" href="#results">
            {page.skip}
          </a>
          <Header />
          <main className="band">
            <div className="in">
              <Reply />
              <ResultsBar />
              <div className="tools row">
                <Chips id="chips" className="chips" keys={firm} clearAll={activeFilters(args).length > 1} fallback=".ctl [data-filters]" />
              </div>
              <div className="want">
                <b id="want">{filters.matters}</b>
                <Wishes className="pills row" labelledBy="want" />
              </div>
              <div className="split">
                <Loosen />
                <HomeList onHover={(id) => map.current?.hover(id)} />
                <MapPanel map={map} onFull={onFull} />
              </div>
            </div>
          </main>
          <MapButton onOpen={() => map.current?.setFull(true)} />
          <Footer>
            <details>
              <summary>{page.behind}</summary>
              <pre id="trace">{`search_listings ${JSON.stringify(args)}`}</pre>
            </details>
          </Footer>
          <DetailsDialog id={details} onClose={() => setDetails(null)} />
          <FiltersDialog
            open={open?.name === "filters"}
            field={open?.name === "filters" ? open.field : undefined}
            onClose={() => setOpen(null)}
            onShow={() => {
              setOpen(null);
              if (!map.current?.isFull()) toList();
            }}
          />
          <CompareDialog open={open?.name === "compare"} onClose={() => setOpen(null)} />
          <BriefDialog homes={toView} onClose={() => setToView(null)} />
          <FloorTextures />
          <Early />
        </div>
      </ViewerContext.Provider>
    </SearchProvider>
  );
}
