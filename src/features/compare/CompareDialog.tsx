import { type CSSProperties, useRef } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import { isHouse } from "~/features/listings/describe.ts";
import { Drawing, useFloorPlan } from "~/features/listings/FloorPlan.tsx";
import { useSearch } from "~/features/search/SearchContext.tsx";
import { Dialog } from "~/ui/Dialog.tsx";
import { compareRows } from "./rows.ts";

function HomeHeading({ home, onOpen }: { home: Listing; onOpen(): void }) {
  const plan = useFloorPlan(home);
  return (
    <th>
      <button type="button" className="link" data-open={home.id} onClick={onOpen}>
        <Drawing className="plan" html={plan} />
        <span>{home.building}</span>
      </button>
      <small>
        {isHouse(home.home_type) ? "House" : `Floor ${home.floor}`}, {home.layout}
      </small>
    </th>
  );
}

function Table({ onClose }: { onClose(): void }) {
  const { catalogue, results, state, pin, openHome } = useSearch();
  const box = useRef<HTMLDivElement>(null);
  const { commute_to } = results.args;
  const comparison = catalogue.engine.compare({ ids: state.pinned, ...(commute_to ? { commute_to } : {}) });
  const homes = comparison.listings;
  return (
    <div className="dbody scroll" id="cmp" ref={box}>
      <div className="scroll">
        <table>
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
            {compareRows(catalogue, results, comparison).map(({ name, cells }) => (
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
                    Remove
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="s">
        A tick marks the best in each row. The real monthly cost spreads the fees you don't get back over two years. It assumes the deposit is returned in full and there are no
        renewal fees.
      </p>
    </div>
  );
}

export function CompareDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  return (
    <Dialog id="compare" title="Compare homes" open={open} onClose={onClose} style={{ "--w": "760px" } as CSSProperties}>
      <Table onClose={onClose} />
    </Dialog>
  );
}
