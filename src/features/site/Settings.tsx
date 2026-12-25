import { useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { rememberLocale } from "~/i18n/choice.ts";
import { CURRENCIES } from "~/i18n/currency.ts";
import { wordsIn } from "~/i18n/index.ts";
import { inOtherLanguage, LANGUAGES, LOCALES, localeOf } from "~/i18n/locale.ts";
import { chooseCurrency, useCurrency } from "~/i18n/useCurrency.ts";
import { GearIcon } from "~/ui/icons.tsx";
import { chooseTheme, THEME_CHOICES, useThemeChoice } from "~/ui/theme.ts";

/** One setting: its name, and what there is to choose from. */
function Setting({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  return (
    <div className="setting">
      <span id={`set-${id}`}>{name}</span>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't be laid out as a row everywhere */}
      <div role="group" aria-labelledby={`set-${id}`}>
        {children}
      </div>
    </div>
  );
}

/** The wheel at the top of every page, with the language, the currency and the theme. The browser opens and closes the window by itself. */
export function Settings() {
  const { pathname, searchStr } = useRouterState({ select: (s) => s.location });
  const locale = localeOf(pathname);
  const currency = useCurrency();
  const theme = useThemeChoice();
  const { settings } = wordsIn(locale).site;
  return (
    <>
      <button type="button" id="gear" popoverTarget="settings" aria-label={settings.title} title={settings.title}>
        <GearIcon size={20} />
      </button>
      <div id="settings" popover="auto" role="dialog" aria-label={settings.title}>
        <Setting id="language" name={settings.language}>
          {LOCALES.map((name) =>
            name === locale ? (
              <span key={name} lang={name} aria-current="true">
                {LANGUAGES[name]}
              </span>
            ) : (
              // A link, as the other language has an address of its own. It loads that page afresh.
              <a key={name} id="lang" href={inOtherLanguage(pathname) + searchStr} lang={name} hrefLang={name} onClick={() => rememberLocale(name)}>
                {LANGUAGES[name]}
              </a>
            ),
          )}
        </Setting>
        <Setting id="currency" name={settings.currency}>
          {CURRENCIES.map((name) => (
            <button key={name} type="button" data-currency={name} aria-pressed={name === currency} onClick={() => chooseCurrency(name)}>
              {settings.currencies[name]}
            </button>
          ))}
        </Setting>
        <Setting id="theme" name={settings.theme}>
          {THEME_CHOICES.map((name) => (
            <button key={name} type="button" data-theme-choice={name} aria-pressed={name === theme} onClick={() => chooseTheme(name)}>
              {settings.themes[name]}
            </button>
          ))}
        </Setting>
        {currency !== "yen" && <p className="s">{settings.rate}</p>}
      </div>
    </>
  );
}
