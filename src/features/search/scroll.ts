import { scrollBehavior } from "~/ui/motion.ts";

const WIDE = 1000;
const box = (selector: string) => document.querySelector<HTMLElement>(selector);

/** A new order starts at its first home, so go back up to it if the list has been scrolled. */
export function toList() {
  const bar = box("#results");
  const top = box(".homes")?.getBoundingClientRect().top;
  if (!bar || top === undefined || top >= bar.getBoundingClientRect().bottom - 1) return;
  scrollTo(0, scrollY + top - bar.offsetHeight - 14);
}

/** Brings the results into view if they are off the bottom of the screen, as on a phone. */
export function toResults() {
  const start = box("#reply:not([hidden])") ?? box("#results");
  if (start && start.getBoundingClientRect().top > innerHeight * (innerWidth < WIDE ? 0.45 : 0.85)) start.scrollIntoView({ behavior: scrollBehavior() });
}

/** Brings the whole map into view, if part of it is off the screen. */
export function toMap() {
  const map = box("#map")?.getBoundingClientRect();
  const bar = box("#results");
  if (!map || !bar || (map.top >= 60 && map.bottom <= innerHeight + 4)) return;
  scrollTo({ top: scrollY + bar.getBoundingClientRect().top - 4, behavior: scrollBehavior() });
}
