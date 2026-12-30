// The pages are finished files, or made by the Worker, so they can be seen before their scripts run. Until then nothing answers.
// What people press or type meanwhile is held by a small script in the head, and done as soon as the page runs.
import { useEffect, useState } from "react";

/** How a button looks while its press waits: pressed at once, and from a second on it breathes. Animations leave the elements as React expects them. */
const LOOK: [PropertyIndexedKeyframes, KeyframeAnimationOptions][] = [
  [{ opacity: 0.55 }, { duration: 120, fill: "forwards" }],
  [{ opacity: 0.25 }, { delay: 1000, duration: 600, iterations: 20, direction: "alternate" }],
];
export function showHeld(button: Animatable) {
  const looks = LOOK.map((look) => button.animate(...look));
  return () => {
    for (const look of looks) look.cancel();
  };
}

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
interface Held {
  /** What was typed or chosen, and where the cursor was. */
  typed: Map<Field, [value: string, cursor?: number | null]>;
  /** Presses the last button that was pressed, unless it means something else by now. */
  press(): void;
}
declare global {
  interface Window {
    /** Ends the holding and hands over what was held. Gone once the page runs. */
    early?: () => Held;
  }
}

/**
 * Runs in the head of every page. Links, menus and whatever else the browser does by itself are left to it.
 * Only the last press counts: someone who presses Send three times wants one message. It also has to mean the same still, which
 * goes by the button's words: "Compare" may turn into "Comparing". The numbers in them don't count, as prices may turn into dollars.
 * The router runs it again when the start page turns into a search. By then the page answers, and nothing may be held any more.
 */
export const HOLD_EARLY = `(() => {
  if (document.readyState !== "loading") return;
  const typed = new Map(), done = new AbortController(), on = { capture: true, signal: done.signal };
  let pressed, name, looks = [];
  const nameOf = (e) => (e.getAttribute("aria-label") || e.textContent).replace(/[\\d.,¥$万円]|ドル/g, "");
  const calm = () => looks.forEach((look) => look.cancel());
  const hold = (button, event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    calm();
    pressed = button;
    name = nameOf(button);
    looks = ${JSON.stringify(LOOK)}.map((look) => button.animate(...look));
  };
  addEventListener("click", (event) => {
    const at = event.target.closest("a, label, summary, input, select, textarea, button, article");
    if (at && at.matches("button:not([popovertarget]), article[data-home]")) hold(at, event);
  }, on);
  addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || !event.target.matches("form textarea")) return;
    hold(event.target.form.querySelector("[type=submit]"), event);
  }, on);
  addEventListener("focusin", ({ target }) => {
    if (target.matches("textarea")) setTimeout(() => typed.has(target) || target.select());
  }, on);
  for (const kind of ["input", "change"]) addEventListener(kind, (event) => {
    event.stopImmediatePropagation();
    typed.set(event.target, [event.target.value, event.target.selectionEnd]);
  }, on);
  window.early = () => {
    delete window.early;
    done.abort();
    calm();
    return { typed, press: () => pressed && pressed.isConnected && nameOf(pressed) === name && pressed.click() };
  };
})()`;

/** Types into a field, or chooses in a menu, so that React hears of it. */
function enter(field: Field, value: string, cursor?: number | null) {
  const menu = field instanceof HTMLSelectElement;
  // React only listens when the value isn't the last one it knows of. It knows of the first of these two and not of the second.
  if (!menu) field.value = `${value} `;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")?.set?.call(field, value);
  if (!menu && cursor != null) field.setSelectionRange(cursor, cursor);
  field.dispatchEvent(new Event(menu ? "change" : "input", { bubbles: true }));
}

function replay() {
  const held = window.early?.();
  if (!held) return;
  const enterAll = (menus: boolean) => {
    for (const [field, [value, cursor]] of held.typed) if (field.isConnected && field instanceof HTMLSelectElement === menus) enter(field, value, cursor);
  };
  enterAll(false);
  // Whoever is in the box already gets what opens with it.
  if (document.activeElement?.matches("textarea")) document.activeElement.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
  // A press comes after the text, which it may send, and before the menus: sorting can take the home away that was pressed.
  setTimeout(() => {
    held.press();
    enterAll(true);
  });
}

/** Every page has this in it, beside its content: the search page starts later than the frame around it. */
export function Early() {
  const [started, setStarted] = useState(false);
  useEffect(() => setStarted(true), []);
  // By the second time the page also has what it only learns in the browser, such as the homes being compared.
  useEffect(() => {
    if (!started) return;
    const timer = setTimeout(replay);
    return () => clearTimeout(timer);
  }, [started]);
  return null;
}
