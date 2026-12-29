import { useSyncExternalStore } from "react";

/** The width below which the style sheets lay pages out for a phone. */
const NARROW = "(max-width: 700px)";

function watch(changed: () => void) {
  const query = matchMedia(NARROW);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** Whether the page is as narrow as on a phone. A page that was made on the server is wide until its scripts run. */
export const useNarrow = () =>
  useSyncExternalStore(
    watch,
    () => matchMedia(NARROW).matches,
    () => false,
  );
