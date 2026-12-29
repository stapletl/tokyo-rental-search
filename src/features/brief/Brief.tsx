import type { ReactNode } from "react";
import type { Words } from "~/i18n/index.ts";
import type { BriefFacts } from "./brief.ts";

/** What someone is looking for, as staff get it. The same on the search page and in the chat of the staff page. */
export function Brief({ facts: { said, wants, matters, open }, words, children }: { facts: BriefFacts; words: Words["brief"]; children?: ReactNode }) {
  const rows: [name: string, list: string[]][] = [
    [words.wants, wants],
    [words.matters, matters],
    [words.open, open],
  ];
  return (
    <div className="brief">
      {said && <p className="said">{words.said(said)}</p>}
      <dl>
        {rows
          .filter(([, list]) => list.length)
          .map(([name, list]) => (
            <div key={name} className={list === open ? "open" : undefined}>
              <dt>{name}</dt>
              <dd>
                {list.map((text) => (
                  <span key={text}>{text}</span>
                ))}
              </dd>
            </div>
          ))}
      </dl>
      {children}
    </div>
  );
}
