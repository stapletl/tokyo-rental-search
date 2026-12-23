import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { furnitureNote, layoutName } from "~/features/listings/describe.ts";
import type { Lang } from "~/i18n/index.ts";
import { useCloseOnBack } from "~/ui/backButton.ts";
import { toast } from "~/ui/toast.ts";
import { useNo3D, Viewer } from "./viewer.ts";

/** The 3D view for the page: opens it from a button, and tells the details window when pictures can be drawn. */
export function useViewerControls(catalogue: Catalogue, lang: Lang, details: string | null, openHome: (id: string) => void) {
  const { words, names } = lang;
  const made = useRef<Viewer | null>(null);
  const no3D = useNo3D();
  const [round, setRound] = useState(0);
  const [close, setClose] = useState<(() => void) | null>(null);
  /** Goes up with every step, so that a slow 3D view does not open over something else. */
  const asked = useRef(0);
  const latest = useRef({ details, openHome, no3D });
  latest.current = { details, openHome, no3D };
  // biome-ignore lint/correctness/useExhaustiveDependencies: opening or closing the details is a step
  useEffect(() => {
    asked.current++;
  }, [details]);
  useCloseOnBack(close !== null, () => close?.());

  const viewer = useCallback(() => {
    made.current ??= new Viewer({
      model: (id) => catalogue.model(catalogue.home(id), lang),
      home: catalogue.home,
      words: { ...words.viewer, size: words.format.size },
      title(id) {
        const home = catalogue.home(id);
        return {
          name: names.building(home.building),
          price: words.homes.aMonth(catalogue.engine.monthly(home)),
          sub: `${layoutName(home, words)} · ${words.format.size(home.size_m2)}`,
          note: furnitureNote(home, words),
        };
      },
      onDetails(id) {
        if (latest.current.details === id) document.querySelector<HTMLElement>("#s-body .go3")?.focus();
        else latest.current.openHome(id);
      },
      onFree: () => setRound((n) => n + 1),
    });
    return made.current;
  }, [catalogue, lang, words, names]);

  const tour = useCallback(
    async (id: string, side: string | undefined, button: HTMLElement) => {
      const mine = ++asked.current;
      const wanted = () => mine === asked.current;
      button.setAttribute("aria-busy", "true");
      try {
        const view = await viewer().show(id, side, wanted, () => {
          // At once, or a quick Back would go to this window, which is already gone.
          flushSync(() => setClose(null));
        });
        if (view) setClose(() => () => view.shut());
      } catch (error) {
        console.warn("The 3D view is not available", error);
        if (!wanted()) return;
        if (latest.current.no3D) latest.current.openHome(id);
        else toast(words.viewer.notLoaded);
      } finally {
        button.removeAttribute("aria-busy");
      }
    },
    [viewer, words],
  );

  return { tour, viewer, round };
}
