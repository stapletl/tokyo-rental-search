import { SitePage } from "~/features/site/SitePage.tsx";
import { staff as english } from "~/i18n/en/staff.ts";
import { staff as japanese } from "~/i18n/ja/staff.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import { Glyph } from "./Glyph.tsx";
import { StaffDay } from "./StaffDay.tsx";

export function StaffPage() {
  const locale = useLocale();
  const words = locale === "ja" ? japanese : english;
  return (
    <SitePage name="staff" heading={words.heading} lead={words.lead}>
      <StaffDay words={words} locale={locale} />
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
