import { type RefObject, useEffect } from "react";

/** Closes something that is open over a page: a press or the focus outside of it, or Escape, after which the focus has to go back. */
export function useDismiss(inside: RefObject<HTMLElement | null>, open: boolean, close: (byEscape: boolean) => void) {
  useEffect(() => {
    if (!open) return;
    const outside = ({ target }: Event) => {
      if (!inside.current?.contains(target as Node)) close(false);
    };
    const onKey = ({ key }: KeyboardEvent) => {
      if (key === "Escape") close(true);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", onKey);
    };
  });
}
