import { useSyncExternalStore } from "react";
import { keptChoice } from "~/ui/choice.ts";
import { CURRENCIES, type Currency } from "./currency.ts";

const chosen = keptChoice("currency", CURRENCIES);
export const chooseCurrency = chosen.set;
/** Pages are made in yen, and turn into dollars as soon as they run. */
export const useCurrency = () =>
  useSyncExternalStore(
    chosen.watch,
    (): Currency => chosen.get() ?? "yen",
    (): Currency => "yen",
  );
