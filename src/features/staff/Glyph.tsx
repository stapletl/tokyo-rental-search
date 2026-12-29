import type { System } from "./scenes.ts";

const PATHS = {
  homes: "M4 11l8-7 8 7v9H4zM10 20v-6h4v6",
  network: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18",
  requests: "M4 5h16v11h-9l-4 4v-4H4zM8 9.2h8M8 12.2h5",
  site: "M3 5h18v14H3zM3 9.5h18M7 13h6M7 16h4",
  figures: "M4 20h16M7 20v-7M12 20V5M17 20v-11",
  contracts: "M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 15.8h4",
  messages: "M9.5 4L7.5 20M16.5 4l-2 16M4.5 9H20M4 15h15.5",
  email: "M3 6h18v13H3zM3.5 6.5l8.5 7 8.5-7",
  calendar: "M4 6h16v14H4zM4 10.5h16M8 3v5M16 3v5",
  plus: "M12 5v14M5 12h14",
  send: "M12 19V5M6 11l6-6 6 6",
  yes: "M5 12.5l4.5 4.5L19 7.5",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.7-4 3.5-6 7.5-6s6.8 2 7.5 6",
  lock: "M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11",
  steps: "M4 20v-5h5v-5h5V5h6",
  // The chat app's own
  sidebar: "M6 5h12a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 6 5zM7.6 9.5v5",
  panel: "M6 5h12a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 6 5zM16.4 9.5v5",
  back: "M14.5 5.5L8 12l6.5 6.5",
  forward: "M9.5 5.5L16 12l-6.5 6.5",
  down: "M7 10l5 5 5-5",
  chats: "M8.5 17.5h-5l1.3-2.2A7 7 0 1 1 17 8.5M20.5 20.5h-4.7a4.2 4.2 0 1 1 3.9-2.6z",
  code: "M7.5 7.5L3 12l4.5 4.5M16.5 7.5L21 12l-4.5 4.5M13.6 5.5l-3.2 13",
  search: "M10.8 4a6.8 6.8 0 1 0 0 13.6 6.8 6.8 0 0 0 0-13.6zM15.8 15.8l4.7 4.7",
  projects: "M7.5 3.8h9M5.8 7.2h12.4M4 10.6h16l-1.1 7.9a2 2 0 0 1-2 1.7H7.1a2 2 0 0 1-2-1.7z",
  library: "M3.2 5h4.6v14H3.2zM7.8 5h4.6v14H7.8zM13.2 5.7l4-1 3.6 13.5-4 1.1z",
  plugins: "M14.8 3.5l-3.2 3.2M20.5 9.2l-3.2 3.2M9.2 6.3l8.5 8.5-2.3 2.3a5.6 5.6 0 0 1-8-.5 5.6 5.6 0 0 1-.5-8zM7 17l-4 4",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  share: "M12 15V4M7.5 8.2L12 3.7l4.5 4.5M4 14v4a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-4",
  list: "M9.5 6H20M9.5 12H20M9.5 18H20M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  mic: "M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21",
  devices:
    "M13 16.5H5.5A2.5 2.5 0 0 1 3 14V6.5A2.5 2.5 0 0 1 5.5 4h12A2.5 2.5 0 0 1 20 6.5V8M8 20.5h5M17.2 11h2.6a1.2 1.2 0 0 1 1.2 1.2v7.1a1.2 1.2 0 0 1-1.2 1.2h-2.6a1.2 1.2 0 0 1-1.2-1.2v-7.1a1.2 1.2 0 0 1 1.2-1.2z",
} satisfies Record<System | string, string>;
export type GlyphName = keyof typeof PATHS;

/** The small line drawings of the staff page. The words beside them say the same. */
export const Glyph = ({ name }: { name: GlyphName }) => (
  <svg className="glyph" data-glyph={name} viewBox="0 0 24 24" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
