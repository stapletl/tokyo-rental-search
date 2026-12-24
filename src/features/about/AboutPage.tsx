import { SitePage } from "~/features/site/SitePage.tsx";
import { about as english } from "~/i18n/en/about.ts";
import { about as japanese } from "~/i18n/ja/about.ts";
import { pagePath } from "~/i18n/locale.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import { FiltersIcon } from "~/ui/icons.tsx";
import { Homes } from "./Homes.tsx";
import { BOLT, WINDOW } from "./icons.tsx";
import { Setup } from "./Setup.tsx";
import { Steps } from "./Steps.tsx";

export type AboutWords = typeof english;

const CHOICE_ICONS = [<FiltersIcon key="filters" />, BOLT, WINDOW];

export function AboutPage() {
  const locale = useLocale();
  const { heading, lead, search, setup, quality, homes, choices, print, next } = locale === "ja" ? japanese : english;
  return (
    <SitePage name="about" heading={heading} lead={lead}>
      <section>
        <h2>{search.title}</h2>
        <Steps words={search} />
      </section>
      <section>
        <h2>{setup.title}</h2>
        <Setup words={setup} />
      </section>
      <section>
        <h2>{quality.title}</h2>
        <dl className="figures">
          {quality.figures.map(([figure, meaning]) => (
            <div key={figure}>
              <dt>{figure}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
        <p className="s">{quality.note}</p>
      </section>
      <section>
        <h2>{homes.title}</h2>
        <Homes words={homes} />
      </section>
      <section>
        <h2>{choices.title}</h2>
        <ul className="choices">
          {choices.list.map(([choice, why], i) => (
            <li key={choice}>
              {CHOICE_ICONS[i]}
              <b>{choice}</b>
              {why}
            </li>
          ))}
        </ul>
      </section>
      <section>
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
        <p className="onward">
          <a href={pagePath("staff", locale)}>{next}</a>
        </p>
      </section>
    </SitePage>
  );
}
