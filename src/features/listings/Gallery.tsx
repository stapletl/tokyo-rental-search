import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import { type Direction, roomsOf, viewsOf } from "~/domain/plans/index.ts";
import { useSearch } from "~/features/search/SearchContext.tsx";
import { useViewer } from "~/features/viewer3d/ViewerContext.tsx";
import { type From, useNo3D } from "~/features/viewer3d/viewer.ts";
import { Drawing } from "~/ui/Drawing.tsx";
import { CubeIcon, NextIcon, PreviousIcon } from "~/ui/icons.tsx";
import { scrollBehavior } from "~/ui/motion.ts";
import { useFloorPlan } from "./FloorPlan.tsx";

interface Slide {
  k: string;
  /** What it is called in full, then as short as the small pictures need it. */
  name: string[];
  /** The 3D view opens at the angle of the picture, or else from the south. */
  side?: Direction;
}
const THUMB = { width: 216, height: 144 };
/** The least width of a small picture and the space between two, in pixels as in details.css, and how much of the last one in view shows. */
const [SMALLEST, GAP, PEEK] = [76, 8, 0.4];
/** The keys that go through the pictures. */
const STEPS: Partial<Record<string, number>> = { arrowleft: -1, a: -1, arrowright: 1, d: 1 };

/**
 * The floor plan, then pictures of a 3D model made from it: every main room from inside, and the home from outside. The pictures are drawn one by one as the window opens:
 * a quick version of each first, then the finished ones. The strip can also be swiped, so where it stands is
 * the truth, and the caption and the small pictures follow it.
 */
export function Gallery({ home, note }: { home: Listing; note: string }) {
  const { tour, lang, catalogue } = useSearch();
  const { gallery } = lang.words.homes;
  const { key } = lang.words.viewer;
  const { viewer, round } = useViewer();
  const no3D = useNo3D();
  const plan = useFloorPlan(home);
  const slides = useMemo((): Slide[] => {
    const plain = (k: "plan" | "all"): Slide => ({ k, name: gallery[k], side: "s" });
    if (no3D) return [plain("plan")];
    const model = catalogue.model(home, lang);
    const rooms = roomsOf(model).map(({ k, type, number }): Slide => {
      const kind = type === "r" && model.studio ? "studio" : type === "l" && home.layout === "1DK" ? "eatIn" : type;
      return { k, name: gallery.rooms[kind].map((name) => (number ? gallery.numbered(name, number) : name)) };
    });
    return [plain("plan"), ...rooms, ...viewsOf(model).map((k): Slide => ({ k, name: gallery[k], side: k })), ...(home.floors_inside > 1 ? [plain("all")] : [])];
  }, [catalogue, gallery, home, lang, no3D]);
  const [at, setAt] = useState(0);
  /** Whether the row of small pictures goes on to the left and to the right of what is in view. */
  const [more, setMore] = useState({ before: false, after: false });
  /** The code that draws the pictures didn't load, so none are coming. */
  const [stuck, setStuck] = useState(false);
  const reel = useRef<HTMLDivElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const explore = useRef<HTMLButtonElement>(null);
  /** The strip is on its way to a picture that was asked for. */
  const sliding = useRef(false);
  const current = useRef(0);

  const look = useCallback((to: number, jump = false) => {
    const strip = reel.current;
    if (!strip) return;
    const n = strip.children.length;
    current.current = (to + n) % n;
    const left = current.current * strip.clientWidth;
    sliding.current = Math.abs(strip.scrollLeft - left) > 2;
    strip.scrollTo({ left, behavior: jump ? "auto" : scrollBehavior() });
    setAt(current.current);
  }, []);

  // Follow the strip when it is swiped.
  useEffect(() => {
    const strip = reel.current;
    if (!strip) return;
    let timer: ReturnType<typeof setTimeout>;
    const standing = () => Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
    const settle = () => {
      if (standing() === current.current) sliding.current = false;
      else if (!sliding.current) {
        current.current = standing();
        setAt(current.current);
      }
    };
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(settle, 90);
    };
    const onEnd = () => {
      sliding.current = false;
      settle();
    };
    const onTouch = () => {
      sliding.current = false;
    };
    const onResize = () => look(current.current, true);
    strip.addEventListener("scroll", onScroll, { passive: true });
    strip.addEventListener("scrollend", onEnd);
    for (const kind of ["pointerdown", "wheel", "touchstart"]) strip.addEventListener(kind, onTouch, { passive: true });
    addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      removeEventListener("resize", onResize);
    };
  }, [look]);

  // The keys work wherever the focus is in this window, but not while another one lies over it. In Safari a press on a button leaves the focus nowhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = STEPS[e.key.toLowerCase()];
      if (!step || no3D || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const mine = reel.current?.closest("dialog");
      const windows = document.querySelectorAll("dialog[open]");
      if (((e.target as Element).closest("dialog") ?? (windows.length === 1 ? windows[0] : null)) !== mine) return;
      e.preventDefault();
      // Held down, it goes on when the last picture has arrived.
      if (e.repeat && sliding.current) return;
      look(current.current + step);
      // From one small picture the focus moves to the next, or its ring would stay behind.
      const row = thumbs.current;
      if (row?.contains(document.activeElement)) (row.children[current.current] as HTMLElement).focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [look, no3D]);

  // If the small pictures don't all fit, they grow until the last one in view is cut off, which says that the row goes on. The arrows and
  // the soft edges say it too.
  useLayoutEffect(() => {
    const [row, wide] = [thumbs.current, reel.current];
    if (!row || !wide || no3D) return;
    const measure = () => {
      const space = row.clientWidth - Number.parseFloat(getComputedStyle(row).paddingLeft);
      const each = SMALLEST + GAP;
      const size = space / (Math.floor(space / each - PEEK) + PEEK) - GAP;
      const strip = row.parentElement as HTMLElement;
      if (row.children.length * each > space) strip.style.setProperty("--each", `${size.toFixed(1)}px`);
      else strip.style.removeProperty("--each");
      see();
    };
    const see = () => {
      const [before, after] = [row.scrollLeft > 4, row.scrollLeft < row.scrollWidth - row.clientWidth - 4];
      setMore((was) => (was.before === before && was.after === after ? was : { before, after }));
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(wide);
    row.addEventListener("scroll", see, { passive: true });
    return () => {
      size.disconnect();
      row.removeEventListener("scroll", see);
    };
  }, [no3D]);
  /** Goes on by as many small pictures as are in view but one, so that nobody loses their place. */
  const scrollRow = (way: 1 | -1) => {
    const row = thumbs.current;
    if (!row) return;
    const [first, second] = row.children as unknown as HTMLElement[];
    const each = second.offsetLeft - first.offsetLeft;
    row.scrollBy({ left: way * each * Math.max(1, Math.floor(row.clientWidth / each) - 1), behavior: scrollBehavior() });
  };

  // Keep the small picture of the current one in view.
  useEffect(() => {
    const row = thumbs.current;
    const thumb = row?.children[at] as HTMLElement | undefined;
    if (row && thumb) row.scrollTo({ left: thumb.offsetLeft - row.clientWidth / 2 + thumb.offsetWidth / 2, behavior: scrollBehavior() });
  }, [at]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new round draws again what was interrupted
  useEffect(() => {
    if (no3D) return;
    const view = viewer();
    let gone = false;
    setStuck(false);
    view
      .photos(home.id, ({ k, canvas }) => {
        if (gone) return;
        const figure = reel.current?.querySelector(`[data-k="${k}"] .photo`);
        if (figure && figure.firstElementChild !== canvas) figure.replaceChildren(canvas);
        const thumb = thumbs.current?.querySelector(`[data-k="${k}"] i`);
        if (thumb) thumb.replaceWith(Object.assign(document.createElement("canvas"), THUMB));
        const small = thumbs.current?.querySelector<HTMLCanvasElement>(`[data-k="${k}"] canvas`)?.getContext("2d");
        if (!small) return;
        small.imageSmoothingQuality = "high";
        small.drawImage(canvas, 0, 0, THUMB.width, THUMB.height);
      })
      .catch(() => !gone && setStuck(true)); // the floor plan is still there
    return () => {
      gone = true;
      view.stopPhotos();
    };
  }, [home.id, no3D, round, viewer]);

  const { name, side } = slides[at] ?? slides[0];
  // From the photo of a room it opens in that room, where the photo was taken.
  const open = ({ k, side }: Slide) => {
    const from: From = side ?? { room: k, rooms: slides.flatMap(({ k, name: [name, short], side }) => (side ? [] : [{ k, name, short }])) };
    if (explore.current) tour(home.id, from, explore.current);
  };

  return (
    <div className="gal" data-stuck={stuck}>
      <div className="hero">
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would change the layout */}
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a strip that scrolls has to be reachable by keyboard */}
        <div className="reel" ref={reel} tabIndex={0} role="group" aria-label={gallery.label}>
          {slides.map((slide) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: the button below does the same
            <figure key={slide.k} data-k={slide.k} aria-label={slide.name[0]} onClick={() => !no3D && open(slide)}>
              <Drawing className="photo" html={slide.k === "plan" ? plan : SOON} />
            </figure>
          ))}
        </div>
        {!no3D && (
          <>
            <button type="button" className="nav prev" data-step="-1" aria-label={gallery.previous} title={key(gallery.previous, "← / A")} onClick={() => look(at - 1)}>
              <PreviousIcon size={20} />
            </button>
            <button type="button" className="nav next" data-step="1" aria-label={gallery.next} title={key(gallery.next, "→ / D")} onClick={() => look(at + 1)}>
              <NextIcon size={20} />
            </button>
            <span className="cap" aria-live="polite">
              {name[0]}
            </span>
            <button type="button" className="go3" ref={explore} data-tour={home.id} data-side={side} onClick={() => open(slides[at] ?? slides[0])}>
              <CubeIcon />
              {gallery.explore}
            </button>
          </>
        )}
      </div>
      {no3D ? (
        <p className="s">{gallery.no3d}</p>
      ) : (
        <>
          {/* The arrows are for a mouse: fingers swipe, and the Tab key brings each small picture into view. */}
          <div className="film" data-before={more.before} data-after={more.after}>
            <div className="thumbs" ref={thumbs}>
              {slides.map((slide, i) => (
                <button
                  type="button"
                  key={slide.k}
                  data-at={i}
                  data-k={slide.k}
                  aria-label={slide.name[0]}
                  title={slide.name[0]}
                  aria-current={i === at}
                  style={{ "--at": i } as CSSProperties}
                  onClick={() => look(i)}
                >
                  <Drawing className="photo" html={slide.k === "plan" ? plan : SOON} />
                  <span>{slide.name[1]}</span>
                </button>
              ))}
            </div>
            <button type="button" className="nav prev" tabIndex={-1} disabled={!more.before} aria-label={gallery.before} title={gallery.before} onClick={() => scrollRow(-1)}>
              <PreviousIcon size={16} />
            </button>
            <button type="button" className="nav next" tabIndex={-1} disabled={!more.after} aria-label={gallery.after} title={gallery.after} onClick={() => scrollRow(1)}>
              <NextIcon size={16} />
            </button>
          </div>
          <p className="s">{gallery.note(note)}</p>
        </>
      )}
    </div>
  );
}

// What a picture shows until it is drawn. React leaves the inside of these alone, so the finished pictures can be put there.
const SOON = '<i class="soon"></i>';
