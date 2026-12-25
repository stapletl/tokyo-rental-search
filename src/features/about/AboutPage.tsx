import { MAKER, MakerLinks } from "~/features/site/Maker.tsx";
import { SitePage } from "~/features/site/SitePage.tsx";
import { about as english } from "~/i18n/en/about.ts";
import { about as japanese } from "~/i18n/ja/about.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import { Homes } from "./Homes.tsx";
import { Making } from "./Making.tsx";
import { Trace } from "./Trace.tsx";

export type AboutWords = typeof english;

export function AboutPage() {
  const locale = useLocale();
  const { heading, lead, search, choices, homes, making, maker, print } = locale === "ja" ? japanese : english;
  return (
    <SitePage name="about" heading={heading} lead={lead}>
      <Trace words={search} locale={locale} />
      <section aria-label={choices.label}>
        <ul className="choices">
          {choices.list.map(([name, why, result]) => (
            <li key={name}>
              <h2>{name}</h2>
              <p>{why}</p>
              <p>{result}</p>
            </li>
          ))}
        </ul>
        <p className="s">{choices.note}</p>
      </section>
      <section>
        <h2>{homes.title}</h2>
        <Homes words={homes} locale={locale} />
        <p className="s">{homes.note}</p>
      </section>
      <section>
        <h2>{making.title}</h2>
        <Making {...making} />
        <p className="s">{making.note}</p>
      </section>
      <section id="maker">
        <h2>{maker.title}</h2>
        <div className="maker">
          <p>
            <b lang="en">{MAKER.name}</b>
            {maker.role}
          </p>
          <p>{maker.why}</p>
          <p className="links-to">
            <MakerLinks />
          </p>
        </div>
      </section>
      <details className="print">
        <summary>{print.title}</summary>
        <dl>
          {print.list.map(([name, text]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </details>
    </SitePage>
  );
}
