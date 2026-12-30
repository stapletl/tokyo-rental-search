import type { ReactNode } from "react";
import type { Summary } from "~/domain/engine/index.ts";
import type { Format } from "~/i18n/en/format.ts";
import type { StaffWords } from "~/i18n/en/staff.ts";
import { Drawing } from "~/ui/Drawing.tsx";
import type { Found } from "./desk.ts";
import { TODAY } from "./exchanges.ts";
import type { CoverName, Mail as MailWords } from "./scenes.ts";

interface Props {
  mail: MailWords;
  /** The homes it is about, and the plans to draw of them. */
  homes?: Summary[];
  found?: Found;
  day: StaffWords["day"];
  format: Format;
}

/** An email to readers, as they would get it: guides, or homes with a short list of them on top. */
export function Mail({ mail: { subject, heading, guides, homes: about, contact, small }, homes = [], found, day, format }: Props) {
  return (
    <article className="mail">
      <header>
        <small>{day.subject}</small> <b>{subject}</b>
      </header>
      <h3>{heading}</h3>
      {guides?.map(({ cover, topics, title, text }) => (
        <section key={title}>
          <Cover name={cover} />
          <div>
            <small>{topics}</small>
            <h4>{title}</h4>
            <p>{text}</p>
          </div>
        </section>
      ))}
      {about && found && (
        <>
          <ol>
            {homes.map(({ id, area, layout, size_m2, monthly_total }) => (
              <li key={id}>
                <span>
                  {found.lang.names.area(area)} <small>{found.lang.words.homes.layoutAndSize(layout, size_m2)}</small>
                </span>
                <b>{format.exact(monthly_total)}</b>
              </li>
            ))}
          </ol>
          <Drawing className="defs" html={found.textures} />
          {homes.map((home, i) => (
            <section key={home.id}>
              <Drawing className="plan" html={found.plans[home.id]} />
              <div>
                <h4>{found.lang.names.building(home.building)}</h4>
                <p>{about[i]}</p>
                <dl>
                  {day.facts(home, found.lang.names.stop(home.station), home.available_from <= TODAY).map(([name, fact]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{fact}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
          ))}
        </>
      )}
      <footer>
        {contact && <p>{contact}</p>}
        <small>{small}</small>
      </footer>
    </article>
  );
}

const WALL = "#d9c7ae";
const HOT = "#c6613f";
const SLATE = "#5b6f79";
/** Small pictures for the guides, all in the same few colours. The words beside them say the same. */
const COVERS: Record<CoverName, ReactNode> = {
  costs: (
    <>
      <path d="M26 14h40v52H26z" fill="#fff" />
      <path d="M33 25h26M33 34h26M33 43h16" stroke={WALL} strokeWidth="4" />
      <circle cx="82" cy="31" r="10" fill="none" stroke={HOT} strokeWidth="6" />
      <path d="M82 43v25M82 55h9M82 65h7" stroke={HOT} strokeWidth="6" fill="none" />
    </>
  ),
  quiet: (
    <>
      <circle cx="98" cy="17" r="7" fill="#fff" />
      <path d="M10 66V18h20v48zM33 66V30h16v36z" fill={SLATE} opacity=".45" />
      <path d="M62 66V44h30v22z" fill="#fff" />
      <path d="M57 46l20-17 20 17z" fill={HOT} />
      <path d="M73 66V53h8v13z" fill={SLATE} />
      <path d="M106 66V52" stroke={SLATE} strokeWidth="3" />
      <circle cx="106" cy="46" r="9" fill="#8ba888" />
      <path d="M0 66h120v14H0z" fill={WALL} />
    </>
  ),
  furnished: (
    <>
      <path d="M0 62h120v18H0z" fill={WALL} />
      <path d="M22 13h30v21H22z" fill="#fff" />
      <path d="M22 34l10-10 7 6 5-4 8 8z" fill="#8ba888" />
      <path d="M20 42a6 6 0 0 1 12 0v5h34v-5a6 6 0 0 1 12 0v23H20z" fill={HOT} />
      <path d="M32 47V36a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v11z" fill="#d97f5f" />
      <path d="M99 66V28" stroke={SLATE} strokeWidth="3" />
      <path d="M89 30l5-15h10l5 15z" fill={SLATE} />
    </>
  ),
};
const Cover = ({ name }: { name: CoverName }) => (
  <svg className="cover" viewBox="0 0 120 80" aria-hidden="true">
    {COVERS[name]}
  </svg>
);
