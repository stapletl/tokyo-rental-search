import { useRouter } from "@tanstack/react-router";
import { type CSSProperties, useRef } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import { isHouse, layoutName } from "~/features/listings/describe.ts";
import { useFloorPlan } from "~/features/listings/FloorPlan.tsx";
import { useSearch, useWords } from "~/features/search/SearchContext.tsx";
import { shortlistOf } from "~/features/search/url.ts";
import { searchPath } from "~/i18n/locale.ts";
import { Dialog } from "~/ui/Dialog.tsx";
import { Drawing } from "~/ui/Drawing.tsx";
import { toast } from "~/ui/toast.ts";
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

/** Copies the homes as a message to send to someone, with a link that opens them side by side. */
function CopyShortlist() {
  const { catalogue, state, lang } = useSearch();
  const router = useRouter();
  const { shortlist } = lang.words.homes;
  async function copy() {
    const homes = state.pinned.map((id) => {
      const home = catalogue.home(id);
      return shortlist.home(lang.names.building(home.building), layoutName(home, lang.words), home.rent + home.management_fee, lang.names.station(home.station));
    });
    const { href } = router.buildLocation({ to: searchPath(lang.locale), search: { ...state.args, ...shortlistOf(state.pinned) } });
    try {
      await navigator.clipboard.writeText([shortlist.heading(homes.length), ...homes, new URL(href, location.origin).href].join("\n"));
      toast(shortlist.copied);
    } catch {
      toast(shortlist.failed);
    }
  }
  return (
    <button type="button" className="plain" id="c-copy" onClick={copy}>
      {shortlist.copy}
    </button>
  );
}

export function CompareDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const { state, askStaff } = useSearch();
  const { brief, homes } = useWords();
  const { compare } = homes;
  return (
    <Dialog id="compare" title={compare.title} open={open} onClose={onClose} style={{ "--w": "760px" } as CSSProperties}>
      <Table onClose={onClose} />
      <div className="dfoot">
        <CopyShortlist />
        <button type="button" className="go2" id="c-view" onClick={() => askStaff(state.pinned)}>
          {brief.view(state.pinned.length)}
        </button>
      </div>
    </Dialog>
  );
}
