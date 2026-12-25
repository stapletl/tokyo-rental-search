import type { CreditsText } from "~/features/site/Footer.tsx";

export const Credits: CreditsText = ({ stations, roads, tiles }) => (
  <>
    Independent prototype. Figures: based on REINS leasing reports and data from Tokyo, Saitama and Chiba prefectures, Yokohama and Kawasaki cities. Stations:{" "}
    <a href={stations}>station_database</a> by Seo-4d696b75, CC BY-SA 4.0, adapted. Map: roads and rivers from the <a href={roads}>Geospatial Information Authority of Japan</a> by
    way of <a href={tiles}>hfu</a>, boundaries from MLIT National Land Numerical Information, all simplified. River widths are approximate. Drawn with MapLibre. 3D models are built
    in your browser from each floor plan and drawn with three.js. Colors and furniture are for illustration only.
  </>
);
