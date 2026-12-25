import type { ReactNode } from "react";

/** A picture that the scripts in scripts/about made. `paper` is for those on light paper, as plans and photos are. */
export const picture = (src: string, paper = "") => <img className={paper} src={src} alt="" width={720} height={540} loading="lazy" />;

/** Steps in pictures, each with its name and a few words: one card, with lines between the pictures. */
export function Strip({ parts, pictures, className = "" }: { parts: string[][]; pictures: ReactNode[]; className?: string }) {
  return (
    <ol className={`strip ${className}`}>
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
