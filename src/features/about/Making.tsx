import type { AboutWords } from "./AboutPage.tsx";
import bare from "./pictures/bare.webp";
import inside from "./pictures/inside.webp";
import living from "./pictures/living.webp";
import mesh from "./pictures/mesh.webp";
import moved from "./pictures/moved.svg";
import rooms from "./pictures/rooms.svg";
import spots from "./pictures/spots.svg";
import walls from "./pictures/walls.svg";
import { picture, Strip } from "./Strip.tsx";

const pictures = [rooms, walls, moved, bare, mesh, living, spots, inside].map((src) => picture(src, "paper"));

/** How the plan of the home above is made and gets its walls, and in the second row how its living room is furnished and photographed. */
export function Making({ parts }: AboutWords["making"]) {
  return <Strip parts={parts} pictures={pictures} className="making" />;
}
