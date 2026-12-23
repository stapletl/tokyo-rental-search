import type { Region } from "./types.ts";

const BOARDING = 5; // minutes of waiting and walking to the platform
const SAME_LINE = 2.5; // changing between services of one line
const THROUGH = 0.5; // staying on a train that runs onto the next line

export interface Reach {
  /** Minutes to each station, from the closest starting place. */
  minutes: Float64Array;
  /** Which starting place that is. */
  origin: Int32Array;
}
export interface Travel {
  (from: number): Float64Array;
  /** From many places at once. */
  nearest(starts: number[]): Reach;
}

/** Minutes by train from one station to every other, over the real rail network. */
export function createTravel({ network, stations }: Pick<Region, "network" | "stations">): Travel {
  // The graph has a node for each station and one for each service standing at a station.
  const N = stations.length;
  const platforms: number[][] = stations.map(() => []);
  const stops: { station: number; code: number; service: number }[] = [];
  const next: [number, number][][] = [];

  for (const [service, { code, stops: calls, mins }] of network.services.entries()) {
    calls.forEach((station, p) => {
      const id = stops.length;
      stops.push({ station, code, service });
      next.push([]);
      platforms[station].push(id);
      if (p) {
        next[id].push([id - 1, mins[p - 1]]);
        next[id - 1].push([id, mins[p - 1]]);
      }
    });
  }

  const through = new Set(network.through.flatMap(([a, b]) => [`${a},${b}`, `${b},${a}`]));
  for (const ids of platforms) {
    for (const a of ids) {
      for (const b of ids) {
        if (a === b || stops[a].service === stops[b].service) continue;
        if (stops[a].code === stops[b].code) next[a].push([b, SAME_LINE]);
        else if (through.has(`${stops[a].code},${stops[b].code}`)) next[a].push([b, THROUGH]);
      }
    }
  }

  const walks: [number, number][][] = stations.map(() => []);
  for (const [a, b, m] of network.walks) {
    walks[a].push([b, m]);
    walks[b].push([a, m]);
  }

  // Dijkstra with one bucket for each tenth of a minute.
  function nearest(starts: number[]): Reach {
    const best = new Float64Array(N + stops.length).fill(Number.POSITIVE_INFINITY);
    const origin = new Int32Array(N + stops.length).fill(-1);
    const buckets: [number, number][][] = [];
    const push = (node: number, t: number, from: number) => {
      if (t >= best[node] - 1e-9) return;
      best[node] = t;
      origin[node] = from;
      const k = Math.round(t * 10);
      buckets[k] ??= [];
      buckets[k].push([node, t]);
    };
    for (const s of starts) push(s, 0, s);
    for (let k = 0; k < buckets.length; k++) {
      for (const [node, t] of buckets[k] ?? []) {
        if (t > best[node] + 1e-9) continue;
        const from = origin[node];
        if (node < N) {
          for (const id of platforms[node]) push(N + id, t + BOARDING, from);
          for (const [to, m] of walks[node]) push(to, t + m, from);
        } else {
          push(stops[node - N].station, t, from);
          for (const [to, m] of next[node - N]) push(N + to, t + m, from);
        }
      }
    }
    return { minutes: best.slice(0, N), origin: origin.slice(0, N) };
  }

  const known = new Map<number, Float64Array>();
  const travel = (from: number) => {
    let minutes = known.get(from);
    if (!minutes) {
      minutes = nearest([from]).minutes;
      known.set(from, minutes);
    }
    return minutes;
  };
  return Object.assign(travel, { nearest });
}
