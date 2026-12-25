import type { ReactNode } from "react";
import { building } from "~/i18n/ja/names.ts";
import type { Locale } from "~/i18n/locale.ts";
import type { AboutWords } from "./AboutPage.tsx";
import { GROUND } from "./found.ts";
import saved from "./pictures/found.json";
import ground from "./pictures/ground.svg";
import dots from "./pictures/homes.svg";
import photo from "./pictures/photo.webp";
import plan from "./pictures/plan.svg";

/** The part of the map beside the plan and the photo. `homes.svg` has a dot for each home in it. */
const PART = { left: 2440, top: 1980, width: 1080, height: 810 };
const { building: NAME, at } = saved.home;
const spot = { left: `${((at[0] - PART.left) / PART.width) * 100}%`, top: `${((at[1] - PART.top) / PART.height) * 100}%` };

const map = (
  <svg viewBox={`${PART.left} ${PART.top} ${PART.width} ${PART.height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <image href={ground} x={GROUND.left} y={GROUND.top} width={GROUND.width} height={GROUND.height} />
  </svg>
);
const picture = (src: string, paper = "") => <img className={paper} src={src} alt="" width={720} height={540} loading="lazy" />;

/** From real data to one made-up home, as the site itself draws it: its place, its plan without the words, and a picture of its 3D model. */
export function Homes({ words: { parts }, locale }: { words: AboutWords["homes"]; locale: Locale }) {
  const pictures: ReactNode[] = [
    map,
    <>
      {map}
      {picture(dots)}
      <i className="one" style={spot} />
      <b className="name" style={spot}>
        {locale === "ja" ? building(NAME) : NAME}
      </b>
    </>,
    picture(plan, "paper"),
    picture(photo, "paper"),
  ];
  return (
    <ol className="origin">
      {parts.map(([name, how], i) => (
        <li key={name}>
          <div>{pictures[i]}</div>
          <p>
            <b>{name}</b>
            {how}
          </p>
        </li>
      ))}
    </ol>
  );
}
