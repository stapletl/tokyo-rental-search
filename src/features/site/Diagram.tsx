// The parts that the diagrams are made of. They are boxes and text of the page, not a picture, so they fold up on a phone,
// follow the theme and are read out in order.
import type { ReactNode } from "react";

/** `engine`: our search engine. `ai`: an AI model. `public`: real public data. `made`: made up. Each has one colour in every diagram. */
export type Kind = "engine" | "ai" | "public" | "made";

export function Figure({ caption, children }: { caption: ReactNode; children: ReactNode }) {
  return (
    <figure className="diagram">
      {children}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** One place where code runs, and what runs there. */
export function Zone({ title, kind, icon, part }: { title: string; kind: Kind; icon: ReactNode; part: string }) {
  return (
    <div className="zone">
      <b>{title}</b>
      <p className={kind}>
        {icon}
        {part}
      </p>
    </div>
  );
}

/** What goes from one place to the next, and what comes back. */
export function Hop({ there, back }: { there: string; back: string }) {
  return (
    <div className="hop">
      <span>{there}</span>
      <span className="back">{back}</span>
    </div>
  );
}
