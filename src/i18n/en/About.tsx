import type { AboutText } from "~/features/search/Footer.tsx";

export const about: AboutText = {
  sections: [
    [
      "What happens when you search",
      "An AI model turns your request into filters, and does nothing else. Ordinary code does the filtering, ranking and sums, so prices and matches come from the data and not from the AI. An MCP server offers the same search to AI apps, as the four tools below.",
    ],
    [
      "Where the sample homes come from",
      "Each area gets homes in proportion to how many rentals were really leased there in early and mid 2026, at that area's average size and price. The homes are invented. Each stands beside a real street at the right walk from its station, but not at a real address. Travel times are estimates. Walking is 80 m a minute and cycling 200 m, along streets a quarter longer than a straight line.",
    ],
    [
      "How the fit score works",
      "Each home scores 0 to 10 for quiet, nightlife, cafés, parks, water and more. Quiet depends on how far it is from main roads, surface railways and busy stations. The others mostly depend on how quickly you can reach an area known for that thing. That list of areas is partly hand-made, so treat scores as a guide. The fit adds up only the things you chose. Open a home to see its parts.",
    ],
  ],
  tools: {
    search_listings: "Ranks and filters the homes, and says what to loosen if little matches.",
    get_listing: "One home in full, with the move-in cost itemised.",
    compare_listings: "Two to five homes, with one-off fees spread over the stay.",
    list_options: "The regions, wards and stations on offer, with typical prices.",
  },
  search: "The search behind the results above",
  Credits: ({ stations, roads, tiles }) => (
    <>
      Independent prototype. Figures: REINS leasing reports, Tokyo, Saitama and Chiba prefectures, Yokohama and Kawasaki cities. Stations: <a href={stations}>station_database</a>{" "}
      by Seo-4d696b75, CC BY 4.0, adapted. Map: roads and rivers from the <a href={roads}>Geospatial Information Authority of Japan</a> by way of <a href={tiles}>hfu</a>,
      boundaries from MLIT National Land Numerical Information, all simplified. River widths are approximate. Drawn with MapLibre. 3D models are built here in the page from each
      floor plan and drawn with three.js. Colours and furniture are made up.
    </>
  ),
};
