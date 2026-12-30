type Side = "n" | "e" | "s" | "w";
const sides: Record<Side, { name: string; letter: string }> = {
  n: { name: "north", letter: "N" },
  e: { name: "east", letter: "E" },
  s: { name: "south", letter: "S" },
  w: { name: "west", letter: "W" },
};

/** The names on floor plans. `room` is the only room of a studio. */
export const plan = {
  /** Drawn on the card, where space is short. */
  drawn: {
    garage: "Garage",
    bedroom: "Bed",
    room: "Room",
    tatami: "Tatami",
    size: (m2: string) => `${m2} m²`,
    label: (layout: string, m2: number) => `Sketch floor plan of a ${layout}, ${m2} square meters`,
  },
  /** In the 3D view. */
  model: { garage: "Garage", bedroom: "Bedroom", room: "Room", tatami: "Tatami", kitchen: "Kitchen", bath: "Bath", closet: "Closet" },
};

type Help = [title: string, rows: [what: string, does: string][]];
const help: Record<"room" | "mouse" | "touch" | "keyboard" | "walls", Help> = {
  room: [
    "In a room",
    [
      ["Drag", "Look around"],
      ["Zoom out", "See the whole home"],
    ],
  ],
  mouse: [
    "Mouse",
    [
      ["Drag", "Turn"],
      ["Right-drag", "Move (or hold Shift)"],
      ["Scroll", "Zoom to the pointer"],
      ["Click a room name", "Go to that room"],
      ["Double-click", "Zoom to that spot"],
    ],
  ],
  touch: [
    "Touch",
    [
      ["One finger", "Turn"],
      ["Two fingers", "Move, pinch and twist"],
      ["Tap a room name", "Go to that room"],
      ["Double-tap", "Zoom to that spot"],
    ],
  ],
  keyboard: [
    "Keyboard",
    [
      ["Arrows", "Turn, with Shift: move"],
      ["+ and −", "Zoom"],
      ["N E S W T", "Look from a side, or the top"],
      ["0", "Start view"],
      ["1 to 3, A", "One floor, or all"],
      ["L, Space", "Names, spin"],
      ["F, Esc", "Full screen, close"],
    ],
  ],
  walls: [
    "Walls",
    [
      ["Auto", "Walls in the way drop down"],
      ["Low", "All walls at waist height"],
      ["Full", "All walls at full height"],
    ],
  ],
};

export const viewer = {
  canvas: "3D model. Arrow keys turn it, plus and minus zoom, shift with arrows moves it.",
  canvasInRoom: "Inside a room of the 3D model. Arrow keys look around, plus zooms in, and zero shows the whole home.",
  building: "Building the model…",
  reloading: "Reloading the 3D view…",
  ready: "The 3D view is ready.",
  noStart: "The 3D view couldn't start. Close it and try again.",
  stopped: "The 3D view stopped. Close it and open it again.",
  notLoaded: "The 3D view didn't load. Check your connection and try again.",
  details: "Details",
  fullScreen: "Full screen",
  leaveFullScreen: "Leave full screen",
  close: "Close the 3D view",
  /** With its key, for the hint under the pointer. */
  key: (what: string, key: string | number) => `${what} (${key})`,
  closeShort: "Close",
  floors: "Floors",
  north: "Turn so that north is up",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  start: "Back to the start view",
  controls: "Controls",
  closeControls: "Close the list of controls",
  /** The switch between the room of a photo, by its name, and all of the home. */
  where: "Where to look from",
  wholeHome: "Whole home",
  chooseRoom: "Choose a room",
  viewFrom: "View from",
  from: "From",
  fromSide: (side: string) => `View from the ${side}`,
  sides,
  above: "View from above",
  top: "Top",
  walls: "Walls",
  wallKinds: {
    cut: ["Auto", "Walls in the way drop down"],
    low: ["Low", "All walls at waist height"],
    full: ["Full", "All walls at full height"],
  },
  names: "Names",
  roomNames: "Room names",
  spin: "Spin",
  spinLong: "Turn by itself",
  space: "Space",
  zoomToRoom: "Zoom to this room",
  allFloors: "All floors",
  all: "All",
  floor: (n: number) => `Floor ${n}`,
  onlyFloor: (n: number) => `Only floor ${n}`,
  tip: {
    room: "Drag to look around.",
    touch: "Drag to turn. Pinch to zoom.",
    twoFingers: " Two fingers to move.",
    mouse: "Drag to turn. Scroll to zoom. Right-drag to move.",
  },
  help,
};
