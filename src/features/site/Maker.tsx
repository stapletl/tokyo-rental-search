import { wordsIn } from "~/i18n/index.ts";
import { pagePath } from "~/i18n/locale.ts";
import { useLocale } from "~/i18n/useLocale.ts";

/** Who built the site. All but the word for the portfolio is the same in both languages. */
export const MAKER = {
  name: "Logan Stapleton",
  portfolio: "https://loganstapleton.dev/",
  links: [
    ["LinkedIn", "https://www.linkedin.com/in/stapletonlogan/"],
    ["GitHub", "https://github.com/stapletl"],
  ],
} as const;

/** Under the name of the site on every page. It leads to the part of the About page that says who this is. */
export function Byline() {
  const locale = useLocale();
  return (
    <a className="by" href={`${pagePath("about", locale)}#maker`}>
      <span>{wordsIn(locale).site.by}</span>
      <b lang="en">{MAKER.name}</b>
    </a>
  );
}

export function MakerLinks() {
  const { portfolio } = wordsIn(useLocale()).site;
  return [[portfolio, MAKER.portfolio] as const, ...MAKER.links].map(([name, href]) => (
    <a key={href} href={href} rel="me">
      {name}
    </a>
  ));
}
