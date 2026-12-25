import { wordsIn } from "~/i18n/index.ts";
import { pagePath } from "~/i18n/locale.ts";
import { useLocale } from "~/i18n/useLocale.ts";

/** Who built the site. The name and the links are the same in both languages. */
export const MAKER = {
  name: "Logan Stapleton",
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

export const MakerLinks = () =>
  MAKER.links.map(([name, href]) => (
    <a key={name} href={href} rel="me">
      {name}
    </a>
  ));
