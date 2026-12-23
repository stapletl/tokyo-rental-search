import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import { useSearch } from "~/features/search/SearchContext.tsx";
import { useViewer } from "~/features/viewer3d/ViewerContext.tsx";
import { useNo3D } from "~/features/viewer3d/viewer.ts";
import { CubeIcon, NextIcon, PreviousIcon } from "~/ui/icons.tsx";
import { scrollBehavior } from "~/ui/motion.ts";
import { Drawing, useFloorPlan } from "./FloorPlan.tsx";

interface Slide {
  key: string;
  name: string;
  short: string;
}
const PLAN: Slide = { key: "plan", name: "Floor plan", short: "Plan" };
const SIDES: Slide[] = [
  { key: "n", name: "From the north", short: "North" },
  { key: "e", name: "From the east", short: "East" },
  { key: "s", name: "From the south", short: "South" },
  { key: "w", name: "From the west", short: "West" },
];
const ALL: Slide = { key: "all", name: "All floors", short: "All" };
const THUMB = { width: 216, height: 144 };

/** The 3D view opens on the side in the picture, or else from the south. */
const sideOf = (slide: Slide) => (SIDES.includes(slide) ? slide.key : "s");

/**
 * The floor plan, then pictures of a 3D model made from it. The pictures are drawn one by one as the window opens:
 * a quick version of each first, then the finished ones. The strip can also be swiped, so where it stands is
 * the truth, and the caption and the small pictures follow it.
 */
export function Gallery({ home, note }: { home: Listing; note: string }) {
  const { tour } = useSearch();
  const { viewer, round } = useViewer();
  const no3D = useNo3D();
  const plan = useFloorPlan(home);
  const slides = no3D ? [PLAN] : [PLAN, ...SIDES, ...(home.floors_inside > 1 ? [ALL] : [])];
  const [at, setAt] = useState(0);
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
      .catch(() => {}); // the floor plan is still there
    return () => {
      gone = true;
      view.stopPhotos();
    };
  }, [home.id, no3D, round, viewer]);

  const open = (slide: Slide) => explore.current && tour(home.id, sideOf(slide), explore.current);
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    look(at + (e.key === "ArrowRight" ? 1 : -1));
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the arrow keys work on any of the buttons inside
    <div className="gal" onKeyDown={onKeyDown}>
      <div className="hero">
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would change the layout */}
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a strip that scrolls has to be reachable by keyboard */}
        <div className="reel" ref={reel} tabIndex={0} role="group" aria-label="Pictures of this home">
          {slides.map((slide) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: "Explore in 3D" does the same
            <figure key={slide.key} data-k={slide.key} aria-label={slide.name} onClick={() => !no3D && open(slide)}>
              <Drawing className="photo" html={slide === PLAN ? plan : SOON} />
            </figure>
          ))}
        </div>
        {!no3D && (
          <>
            <button type="button" className="nav prev" data-step="-1" aria-label="Previous picture" onClick={() => look(at - 1)}>
              <PreviousIcon size={20} />
            </button>
            <button type="button" className="nav next" data-step="1" aria-label="Next picture" onClick={() => look(at + 1)}>
              <NextIcon size={20} />
            </button>
            <span className="cap" aria-live="polite">
              {slides[at]?.name}
            </span>
            <button type="button" className="go3" ref={explore} data-tour={home.id} data-side={sideOf(slides[at] ?? PLAN)} onClick={() => open(slides[at] ?? PLAN)}>
              <CubeIcon />
              Explore in 3D
            </button>
          </>
        )}
      </div>
      {no3D ? (
        <p className="s">This browser can't show 3D pictures, so here is the floor plan.</p>
      ) : (
        <>
          <div className="thumbs" ref={thumbs}>
            {slides.map((slide, i) => (
              <button type="button" key={slide.key} data-at={i} data-k={slide.key} aria-label={slide.name} title={slide.name} aria-current={i === at} onClick={() => look(i)}>
                <Drawing className="photo" html={slide === PLAN ? plan : WAITING} />
                <span>{slide.short}</span>
              </button>
            ))}
          </div>
          <p className="s">Pictures of a 3D model made from the floor plan. {note}</p>
        </>
      )}
    </div>
  );
}

// React leaves the inside of these alone, so the finished pictures can be put there.
const SOON = '<div class="soon"></div>';
const WAITING = "<i></i>";
