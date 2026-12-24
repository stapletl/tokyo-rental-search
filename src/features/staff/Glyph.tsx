import type { System } from "./scenes.ts";

const PATHS = {
  homes: "M4 11l8-7 8 7v9H4zM10 20v-6h4v6",
  network: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18",
  viewings: "M12 7.5a4 4 0 1 0 8 0 4 4 0 0 0-8 0zM13 10.5L4 19.5M7 16.5l2.5 2.5M10 13.5l2 2",
  applications: "M6 3h9l4 4v14H6zM9.5 12h6M9.5 16h6",
  email: "M3 6h18v13H3zM3.5 6.5l8.5 7 8.5-7",
  calendar: "M4 6h16v14H4zM4 10.5h16M8 3v5M16 3v5",
  plus: "M12 5v14M5 12h14",
  send: "M12 19V5M6 11l6-6 6 6",
  yes: "M5 12.5l4.5 4.5L19 7.5",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.7-4 3.5-6 7.5-6s6.8 2 7.5 6",
  steps: "M4 20v-5h5v-5h5V5h6",
} satisfies Record<System | string, string>;
export type GlyphName = keyof typeof PATHS;

/** The small line drawings of the staff page. The words beside them say the same. */
export const Glyph = ({ name }: { name: GlyphName }) => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
