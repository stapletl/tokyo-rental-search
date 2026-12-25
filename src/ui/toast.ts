// A short message above everything else, open windows included.
let box: HTMLDivElement | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
/** The window that the message is in, if any. */
let within: HTMLDialogElement | undefined;
/** Where the keyboard was before it went to the button. */
let from: HTMLElement | null = null;
let byKeyboard = false;
if (typeof document !== "undefined") {
  document.addEventListener("keydown", () => (byKeyboard = true), true);
  document.addEventListener("pointerdown", () => (byKeyboard = false), true);
}

export interface Action {
  label: string;
  run(): void;
}
const FOR_READING = 6000;
const FOR_ACTING = 10_000;

function make() {
  const made = document.createElement("div");
  made.id = "toast";
  made.popover = "manual";
  made.setAttribute("role", "status");
  // Escape takes only the message away. Tab goes on from where the keyboard was, not from the end of the page.
  made.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      hide();
    } else if (e.key === "Tab" && from?.isConnected) from.focus({ preventScroll: true });
  });
  return made;
}
function hideAfter(ms: number) {
  clearTimeout(timer);
  // It waits for whoever is about to press its button.
  timer = setTimeout(() => (box?.matches(":hover, :focus-within") ? hideAfter(FOR_READING) : hide()), ms);
}
function hide() {
  const focused = box?.contains(document.activeElement);
  box?.hidePopover();
  if (focused && from?.isConnected) from.focus({ preventScroll: true });
}

/** Nothing beside an open window can be pressed, so the message goes into it, and back to the page when it closes. */
function place(shown: HTMLDivElement) {
  within?.removeEventListener("close", follow);
  within = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1);
  within?.addEventListener("close", follow);
  const parent = within ?? document.body;
  if (shown.parentNode !== parent) parent.appendChild(shown);
  // Clear of the buttons at the foot of a window.
  const foot = within?.querySelector(".dfoot")?.getBoundingClientRect();
  shown.style.bottom = foot ? `${innerHeight - foot.top + 12}px` : "";
  if (!shown.matches(":popover-open")) shown.showPopover();
}
function follow() {
  if (box?.matches(":popover-open")) place(box);
}

/** Shows a message, with a button if there is something to do about it. Returns a function that takes it away early. */
export function toast(text: string, action?: Action) {
  box ??= make();
  const shown = box;
  const said = document.createElement("span");
  said.textContent = text;
  shown.replaceChildren(said);
  place(shown);
  hideAfter(action ? FOR_ACTING : FOR_READING);
  if (action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", action.run);
    shown.appendChild(button);
    // The button that was pressed is often gone by now, and this one is at the end of the page.
    if (byKeyboard) {
      from = document.activeElement as HTMLElement | null;
      button.focus({ preventScroll: true });
    }
  }
  return () => {
    if (said.parentNode === shown) hide();
  };
}
