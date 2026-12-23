export const prefersCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const scrollBehavior = (): ScrollBehavior => (prefersCalm() ? "auto" : "smooth");
/** A device without a mouse, where the map is a preview until it is opened. */
export const isTouch = () => matchMedia("(hover: none)").matches;
