import { Figure, Hop, Zone } from "~/features/site/Diagram.tsx";
import { SearchIcon } from "~/ui/icons.tsx";
import type { AboutWords } from "./AboutPage.tsx";
import { SPARK, TALK } from "./icons.tsx";

type Words = AboutWords["setup"];

const LOOKS = { engine: ["engine", <SearchIcon key="search" />], model: ["ai", SPARK], assistant: ["ai", TALK] } as const;

/** Where the search engine and the AI run, on the site and in an AI app, and what goes between them. */
export function Setup({ words: { sides, zones, boxes, hops, caption } }: { words: Words }) {
  const zone = (place: keyof Words["zones"], part: keyof Words["boxes"]) => {
    const [kind, icon] = LOOKS[part];
    return <Zone title={zones[place]} kind={kind} icon={icon} part={boxes[part]} />;
  };
  const hop = ([there, back]: string[]) => <Hop there={there} back={back} />;
  return (
    <Figure caption={caption}>
      <div className="sides">
        <div>
          <h3>{sides[0]}</h3>
          <div className="line">
            {zone("browser", "engine")}
            {hop(hops.words)}
            {zone("server", "engine")}
            {hop(hops.words)}
            {zone("ai", "model")}
          </div>
        </div>
        <div>
          <h3>{sides[1]}</h3>
          <div className="line">
            {zone("app", "assistant")}
            {hop(hops.tools)}
            {zone("mcp", "engine")}
          </div>
        </div>
      </div>
    </Figure>
  );
}
