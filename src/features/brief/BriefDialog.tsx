import type { CSSProperties } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import { layoutName } from "~/features/listings/describe.ts";
import { useFloorPlan } from "~/features/listings/FloorPlan.tsx";
import { useSearch } from "~/features/search/SearchContext.tsx";
import { pagePath } from "~/i18n/locale.ts";
import { Dialog } from "~/ui/Dialog.tsx";
import { Drawing } from "~/ui/Drawing.tsx";
import { PersonIcon } from "~/ui/icons.tsx";
import { Brief } from "./Brief.tsx";
import { briefOf } from "./brief.ts";

function HomeToView({ home }: { home: Listing }) {
  const { words, names } = useSearch().lang;
  const { homes, brief } = words;
  return (
    <li>
      <Drawing className="plan" html={useFloorPlan(home)} />
      <b>{names.building(home.building)}</b>
      <small>{brief.home(layoutName(home, words), homes.aMonth(home.rent + home.management_fee), homes.walkTo(home.walk_minutes, names.station(home.station)))}</small>
    </li>
  );
}

/** Leads from where the search can't help any further to a person. */
export function AskStaff() {
  const { askStaff, lang } = useSearch();
  return (
    <button type="button" className="toStaff" data-ask="" onClick={() => askStaff([])}>
      <PersonIcon />
      {lang.words.brief.ask}
    </button>
  );
}

/** `homes`: the ids of those to view, none for a question, or null while it is closed. It only shows what staff would get: nothing is sent. */
export function BriefDialog({ homes, onClose }: { homes: string[] | null; onClose(): void }) {
  const { catalogue, state, lang } = useSearch();
  const { brief } = lang.words;
  const n = homes?.length ?? 0;
  return (
    <Dialog id="brief" title={n ? brief.view(n) : brief.ask} open={homes !== null} onClose={onClose} style={{ "--w": "520px" } as CSSProperties}>
      <div className="dbody">
        <p>{brief.lead}</p>
        <Brief facts={briefOf(state, n, lang)} words={brief}>
          {homes && n > 0 && (
            <>
              <h3>{brief.toView}</h3>
              <ul>
                {homes.map((id) => (
                  <HomeToView key={id} home={catalogue.home(id)} />
                ))}
              </ul>
            </>
          )}
        </Brief>
        <p className="s">{brief.demo}</p>
      </div>
      <div className="dfoot">
        <a className="go2" href={`${pagePath("staff", lang.locale)}#client`}>
          {brief.next}
        </a>
      </div>
    </Dialog>
  );
}
