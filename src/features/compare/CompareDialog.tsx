import { type CSSProperties, useRef } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import { isHouse } from "~/features/listings/describe.ts";
import { useFloorPlan } from "~/features/listings/FloorPlan.tsx";
import { useSearch, useWords } from "~/features/search/SearchContext.tsx";
import { Dialog } from "~/ui/Dialog.tsx";
import { Drawing } from "~/ui/Drawing.tsx";
import { compareRows } from "./rows.ts";

function HomeHeading({ home, onOpen }: { home: Listing; onOpen(): void }) {
  const plan = useFloorPlan(home);
  const { words, names } = useSearch().lang;
  const { compare } = words.homes;
  return (
    <th>
      <button type="button" className="link" data-open={home.id} onClick={onOpen}>
        <Drawing className="plan" html={plan} />
        <span>{names.building(home.building)}</span>
      </button>
      <small>{isHouse(home.home_type) ? compare.house(home.layout) : compare.onFloor(home.floor, home.layout)}</small>
    </th>
  );
}

function Table({ onClose }: { onClose(): void }) {
  const { catalogue, results, state, pin, openHome, lang } = useSearch();
  const { compare } = lang.words.homes;
  const box = useRef<HTMLDivElement>(null);
  const { commute_to } = results.args;
  const comparison = catalogue.engine.compare({ ids: state.pinned, ...(commute_to ? { commute_to } : {}) });
  const homes = comparison.listings;
  return (
    <div className="dbody scroll" id="cmp" ref={box}>
      <div className="scroll">
        <table style={{ "--homes": homes.length } as CSSProperties}>
          <thead>
            <tr>
              <th />
              {homes.map((h) => (
                <HomeHeading
                  key={h.id}
                  home={catalogue.home(h.id)}
                  onOpen={() => {
                    onClose();
                    openHome(h.id);
                  }}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {compareRows(catalogue, results, comparison, lang).map(({ name, cells }) => (
              <tr key={name}>
                <th>{name}</th>
                {cells.map(({ text, best }, i) => (
                  <td key={homes[i].id} className={best ? "win" : undefined}>
                    {text}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="end">
              <th />
              {homes.map((h) => (
                <td key={h.id}>
                  <button
                    type="button"
                    className="link"
                    data-pin={h.id}
                    onClick={() => {
                      pin(h.id);
                      setTimeout(() => box.current?.querySelector("button")?.focus());
                    }}
                  >
                    {compare.remove}
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="s">{compare.note}</p>
    </div>
  );
}

export function CompareDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const { compare } = useWords().homes;
  return (
    <Dialog id="compare" title={compare.title} open={open} onClose={onClose} style={{ "--w": "760px" } as CSSProperties}>
      <Table onClose={onClose} />
    </Dialog>
  );
}
