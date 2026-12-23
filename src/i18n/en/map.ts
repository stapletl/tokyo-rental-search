import { format, plural } from "./format.ts";

const { count, yen } = format;

export const map = {
  label: "Map of matching homes",
  skip: "Skip the map",
  open: "Open the map",
  opening: "Opening the map…",
  close: "Close the map",
  button: "Map",
  ask: "Describe a home",
  search: "Search",
  clearArea: "Clear area",
  fullScreen: "Full screen",
  fullScreenMap: "Full screen map",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  fit: "Show all matching homes",
  draw: "Draw an area",
  shadeBy: "Shade the map by",
  shades: { none: "Shading: off", travel: "Shading: travel time", price: "Shading: price per m²" },
  closeHome: "Close this home",
  unable: "This browser can't draw the map.",
  failed: "The map didn't load. Check your connection and try again.",
  reload: "The map didn't load. Reload the page to try again.",
  restWorks: "The list and filters work as usual.",

  /** Who made the ground. The first is a link. */
  credit: ["GSI Japan", ", MLIT, station_database"],

  pins: (n: number) => `${n} homes`,
  pinLabel: (building: string, cost: number) => `${building}, ${yen(cost)} a month`,
  pinsLabel: (n: number, from: number) => `${n} homes from ${yen(from)} a month`,
  recommended: (label: string) => `${label}, includes a recommended home`,
  /** As wide as the widest pin with a price, and with a number: names on the map keep clear of these. */
  widest: { price: "¥000k", many: "00" },
  here: "Here",
  to: (station: string) => `To ${station}`,
  minutes: (n: number) => `${n} min`,
  whereTo: "Travel time to where?",
  choose: "Choose a station",
  rent: "Rent per m² a month",
  rentEnds: ["under ¥2,000", "¥4,000+"],
  showArea: (homes: number) => `Show ${plural(homes, "home")} in this area`,
  noneInArea: "No matching homes in this area",
  /** `good`: all the homes on the map fit well. */
  inView: (here: number, all: number, good: boolean) => `${count(here)} of ${plural(all, good ? "good fit" : "home")} in view`,
  goodOf: (good: number, all: number) => `${plural(good, "good fit")} of ${count(all)} homes`,
  nothing: "Nothing matches all of that.",
  dropOne: " Drop one to see more:",
  more: (n: number) => `${count(n)} more`,
  moreHow: "Zoom in, or see the list",
  drawHint: "Draw around the area you want",
  drawAgain: "Draw a loop around the area",
  commuteHere: "Commute to here",
  seeHomes: (n: number) => `See ${plural(n, "home")}`,
  noneAtStation: "No matching homes at this station.",
  closeStation: "Close popup",
  /** A ward on the map goes by its last name: "Yokohama Kohoku" as "Kohoku". */
  ward: (ward: string) => ward.split(" ").at(-1) ?? ward,
  /** The city that a station marks the middle of, where the two have different names. */
  city: (station: string) => (station === "Omiya" ? "Saitama" : station),
};
