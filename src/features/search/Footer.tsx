import { useSearch } from "./SearchContext.tsx";

const STATIONS = "https://github.com/Seo-4d696b75/station_database";
const MAP_DATA = "https://github.com/gsi-cyberjapan/experimental_rdcl";
const MAP_SOURCE = "https://github.com/hfu/rdcl-vt";

/** How it works, and the credits, which the data licences ask for. */
export function Footer() {
  const { trace, args } = useSearch().state;
  const calls = trace.length ? trace : [["search_listings", args] as const];
  return (
    <footer className="band how" id="how">
      <div className="in">
        <div className="cols">
          <section>
            <h2>What happens when you search</h2>
            <p>
              An AI model reads your request and calls the same four tools the MCP server offers. The tools do the filtering, ranking and sums, so prices and matches come from the
              data and not from the model's memory.
            </p>
          </section>
          <section>
            <h2>Where the sample homes come from</h2>
            <p>
              Each area gets homes in proportion to how many rentals were really leased there in early and mid 2026, at that area's average size and price. The homes are invented.
              Each stands beside a real street at the right walk from its station, but not at a real address. Travel times are estimates. Walking is 80 m a minute and cycling 200
              m, along streets a quarter longer than a straight line.
            </p>
          </section>
          <section>
            <h2>How the fit score works</h2>
            <p>
              Each home scores 0 to 10 for quiet, nightlife, cafés, parks, water and more. Quiet depends on how far it is from main roads, surface railways and busy stations. The
              others mostly depend on how quickly you can reach an area known for that thing. That list of areas is partly hand-made, so treat scores as a guide. The fit adds up
              only the things you chose. Open a home to see its parts.
            </p>
          </section>
        </div>
        <ul>
          <li>
            <b>search_listings</b>Ranks and filters the homes, and says what to loosen if little matches.
          </li>
          <li>
            <b>get_listing</b>One home in full, with the move-in cost itemised.
          </li>
          <li>
            <b>compare_listings</b>Two to five homes, with one-off fees spread over the stay.
          </li>
          <li>
            <b>list_options</b>The regions, wards and stations on offer, with typical prices.
          </li>
        </ul>
        <details>
          <summary>Tool calls behind the results above</summary>
          <pre id="trace">{calls.map(([name, input]) => `${name} ${JSON.stringify(input)}`).join("\n")}</pre>
        </details>
        <p className="s">
          Independent prototype. Figures: REINS leasing reports, Tokyo, Saitama and Chiba prefectures, Yokohama and Kawasaki cities. Stations:{" "}
          <a href={STATIONS}>station_database</a> by Seo-4d696b75, CC BY 4.0, adapted. Map: roads and rivers from the{" "}
          <a href={MAP_DATA}>Geospatial Information Authority of Japan</a> by way of <a href={MAP_SOURCE}>hfu</a>, boundaries from MLIT National Land Numerical Information, all
          simplified. River widths are approximate. Drawn with MapLibre. 3D models are built here in the page from each floor plan and drawn with three.js. Colours and furniture
          are made up.
        </p>
      </div>
    </footer>
  );
}
