import { useMemo } from "react";
import { SitePage } from "~/features/site/SitePage.tsx";
import { staff as english } from "~/i18n/en/staff.ts";
import { wordsIn } from "~/i18n/index.ts";
import { staff as japanese } from "~/i18n/ja/staff.ts";
import { useCurrency } from "~/i18n/useCurrency.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import { Glyph } from "./Glyph.tsx";
import { StaffDay } from "./StaffDay.tsx";

export function StaffPage() {
  const locale = useLocale();
  const { format } = wordsIn(locale, useCurrency());
  const words = useMemo(() => (locale === "ja" ? japanese : english)(format), [locale, format]);
  return (
    <SitePage name="staff" heading={words.heading} lead={words.lead}>
      <StaffDay words={words} locale={locale} format={format} />
      <ul className="points">
        {words.points.map(({ glyph, title, text }) => (
          <li key={title}>
            <Glyph name={glyph} />
            <h2>{title}</h2>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </SitePage>
  );
}
