/** What staff get when someone wants help from a person. Never "agent": beside an AI search, that sounds like another AI. */
export const brief = {
  /** On a card, in the details and in the comparison: they name what happens, not who does it. */
  view: (homes: number): string => (homes === 1 ? "Request a viewing" : "Request viewings"),
  viewOf: (building: string) => `Request a viewing of ${building}`,
  /** Where the search can't help any further. */
  ask: "Ask our staff",
  lead: "This is what our staff would get. A person answers, not an AI.",
  /** What the person typed, as they typed it. */
  said: (words: string) => `“${words}”`,
  wants: "Looking for",
  matters: "What matters most",
  open: "No filter for",
  toView: "To view",
  /** A home on one line. */
  home: (layout: string, cost: string, walk: string) => `${layout}, ${cost}, ${walk}`,
  demo: "This is a demo with example homes. Nothing is sent, and we don't ask who you are.",
  next: "See what staff do with it",
};
