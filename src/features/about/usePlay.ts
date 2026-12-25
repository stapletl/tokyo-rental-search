import { type RefObject, useEffect, useState } from "react";
import type { Moment } from "./moments.ts";

/** Whether an element is on the screen, all of it or at least half. */
function useInView(at: RefObject<HTMLElement | null>, share: number) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!at.current) return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: share });
    watch.observe(at.current);
    return () => watch.disconnect();
  }, [at, share]);
  return seen;
}

/**
 * Plays the moments one after the other. The page is made with the last one, which is the finished picture: that is what
 * you see without scripts, and what you keep if you want no motion. Otherwise it starts by itself, once half of the table
 * can be seen. All of it would never be, on a small laptop.
 */
export function usePlay(moments: Moment[], table: RefObject<HTMLElement | null>, map: RefObject<HTMLElement | null>) {
  const last = moments.length - 1;
  const [index, setIndex] = useState(last);
  const [playing, setPlaying] = useState(false);
  /** From here on scripts decide what is shown. Until then the style sheet hides what is about to play. */
  const [live, setLive] = useState(false);
  const tableSeen = useInView(table, 0.5);
  const mapSeen = useInView(map, 0.5);
  /** Nothing has played yet, and nobody has pressed anything. */
  const [waiting, setWaiting] = useState(true);

  useEffect(() => {
    if (live) return;
    setLive(true);
    // On a slow connection the finished picture is already shown by now, and then it stays.
    const hidden = table.current && getComputedStyle(table.current).getPropertyValue("--hidden") === "yes";
    if (hidden) setIndex(0);
    else setWaiting(false);
  }, [live, table]);
  useEffect(() => {
    if (!live || !tableSeen || !waiting) return;
    setWaiting(false);
    setPlaying(true);
  }, [live, tableSeen, waiting]);

  // On a phone the map is further down. The homes stay until it can be seen, while the table is done.
  const holds = playing && !mapSeen && moments[index].stop > 2 && !moments[index].out && !!moments[index + 1]?.out;
  /** Whether the homes are late, or were. The table then stays done, and doesn't go back to an earlier moment. */
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (holds) setHeld(true);
  }, [holds]);
  useEffect(() => {
    if (!playing || holds) return;
    const timer = setTimeout(() => (index === last ? setPlaying(false) : setIndex(index + 1)), moments[index].ms);
    return () => clearTimeout(timer);
  }, [playing, holds, index, last, moments]);

  function open(to: number, play = false) {
    setWaiting(false);
    setHeld(false);
    setIndex(to);
    setPlaying(play);
  }
  return { index, playing: playing && !holds, held: held || holds, live, waiting, open };
}
