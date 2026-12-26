import type { Reason, Wish } from "./types.ts";
import { PLACE_NOUN, WATER_VIEW } from "./words.ts";

/** "Asakusa (Tsukuba Express)" as "Asakusa": in a sentence the line would only confuse. */
export const shortStation = (name: string) => name.replace(/ \(.*/, "");

/** Reasons that count against a home, or only half for it. They are marked differently. */
const AGAINST: Reason["kind"][] = ["noisy", "no water", "not family", "not cheap", "not high"];
export const isAgainst = ({ kind }: Reason) => AGAINST.includes(kind);
export const isDrawback = (reason: Reason) => reason.kind === "fairly quiet" || isAgainst(reason);

const NOISE = { road: "close to a main road", rail: "close to the railway", crowd: "in a busy area" };

/** A reason in English, for the tools and the English page. */
export function sayReason(r: Reason): string {
  switch (r.kind) {
    case "near":
      return `${r.minutes} min ${r.on_foot ? "walk" : "by train"} to ${shortStation(r.station)} (${r.wishes.map((w: Wish) => PLACE_NOUN[w]).join(", ")})`;
    case "quiet": {
      const road = r.road_m === null ? null : `${r.road_m} m from a main road`;
      if (r.rail_m !== null) return `quiet spot, ${r.rail_m} m from the railway${road ? `, ${road}` : ""}`;
      return `quiet spot, ${road ?? "no main road nearby"}`;
    }
    case "fairly quiet":
      return "fairly quiet";
    case "noisy":
      return `not very quiet, ${NOISE[r.by]}`;
    case "water":
      return r.metres < 20 ? "right by the water" : `${r.metres} m from the water`;
    case "river":
      return "near the river";
    case "no water":
      return "not near water";
    case "family":
      return "family area";
    case "not family":
      return "not especially a family area";
    case "commute":
      return `${r.minutes} min to ${r.to}`;
    case "cheap":
      return `cheaper than ${r.percent}% of all homes`;
    case "not cheap":
      return "not one of the cheaper homes";
    case "size":
      return `${r.m2} m²`;
    case "built":
      return `built ${r.year}`;
    case "walk":
      return `${r.minutes} min to the station`;
    case "view":
      return WATER_VIEW;
    case "high floor":
      return `high up, on floor ${r.floor}`;
    case "not high":
      return "not high up";
  }
}
