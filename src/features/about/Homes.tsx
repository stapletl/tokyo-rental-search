import { Figure } from "~/features/site/Diagram.tsx";
import type { AboutWords } from "./AboutPage.tsx";
// One made-up home, TR-1722, as the site itself draws it: its plan, without the words, and a picture of its 3D model.
// `homes.svg` has a dot for each home in this part of the map. After making the homes anew, make these anew too.
import dots from "./pictures/homes.svg";
import photo from "./pictures/photo.webp";
import plan from "./pictures/plan.svg";

const picture = (src: string) => <img src={src} alt="" width={720} height={480} loading="lazy" />;
/** The still picture of the map, from the same corner as the dots. */
const map = (
  <svg viewBox="2250 1920 1650 1100" aria-hidden="true">
    <image href="/map/preview.svg" width="5888" height="4864" />
  </svg>
);

/** Real data on the left, and what is made from it. */
export function Homes({ words: { parts, real, caption } }: { words: AboutWords["homes"] }) {
  return (
    <Figure caption={caption}>
      <ol className="chain">
        <li>
          <div className="part public">
            <div className="picture">{map}</div>
            <b>{parts.map}</b>
            <small>{real}</small>
          </div>
        </li>
        <li>
          <div className="part made">
            <div className="picture">
              {map}
              {picture(dots)}
            </div>
            <b>{parts.homes}</b>
          </div>
        </li>
        <li>
          <div className="part made">
            <div className="picture">{picture(plan)}</div>
            <b>{parts.plan}</b>
          </div>
        </li>
        <li>
          <div className="part made">
            <div className="picture">{picture(photo)}</div>
            <b>{parts.photo}</b>
          </div>
        </li>
      </ol>
    </Figure>
  );
}
