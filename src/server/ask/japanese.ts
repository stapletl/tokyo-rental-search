import type { Engine, SearchArgs } from "~/domain/engine/index.ts";
import { languageFor } from "~/i18n/index.ts";

/**
 * A tool's result with Japanese names for an answer in Japanese, so that the model does not make up how a station or a
 * building is written. Each stands next to the name in the data (`station` and `station_ja`), which the tools take.
 */
export function withJapaneseNames(engine: Engine, result: unknown, args: SearchArgs = {}): unknown {
  const { names, words } = languageFor("ja", engine);
  const written: Record<string, (name: string) => string> = { building: names.building, area: names.area, station: names.station, to: names.station, name: names.station };

  function add(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(add);
    if (!value || typeof value !== "object") return value;
    const from = value as Record<string, unknown>;
    const home = typeof from.id === "string" ? engine.home(from.id) : undefined;
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(from)) {
      out[key] = add(v);
      // The reasons behind a fit are often repeated on the card, so they come in Japanese only.
      if (key === "why" && home) out[key] = engine.reasonsFor(home, args).map((r) => words.homes.reason(r, names));
      if (key === "lines" && Array.isArray(v)) out.lines_ja = v.map(names.line);
      const name = typeof v === "string" ? written[key]?.(v) : undefined;
      if (name && name !== v) out[`${key}_ja`] = name;
    }
    return out;
  }
  return add(result);
}
