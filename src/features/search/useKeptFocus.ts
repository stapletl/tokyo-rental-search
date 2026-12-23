import { type RefObject, useLayoutEffect, useRef } from "react";

/**
 * Pressing a button that then goes away, such as the cross on a chip, would lose the keyboard's place.
 * Call the returned function with that button, and the one that takes its position gets the focus.
 */
export function useKeptFocus(box: RefObject<HTMLElement | null>, fallback: string) {
  const at = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (at.current === null) return;
    const left = box.current?.children;
    const next = left?.[Math.min(at.current, left.length - 1)] ?? document.querySelector(fallback);
    at.current = null;
    if (next instanceof HTMLElement) next.focus({ preventScroll: true });
  });
  return (button: Element) => {
    at.current = [...(button.parentNode?.children ?? [])].indexOf(button);
  };
}

/** After "show more", the first home that was added gets the focus. */
export function useFocusNewHome(list: RefObject<HTMLElement | null>) {
  const at = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (at.current === null) return;
    list.current?.querySelectorAll<HTMLElement>(".name")[at.current]?.focus({ preventScroll: true });
    at.current = null;
  });
  return (index: number) => {
    at.current = index;
  };
}
