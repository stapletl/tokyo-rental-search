// A short message above everything else, open dialogs included.
let box: HTMLDivElement | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

export function toast(text: string) {
  if (!box) {
    box = document.createElement("div");
    box.id = "toast";
    box.popover = "manual";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  const shown = box;
  shown.textContent = text;
  if (!shown.matches(":popover-open")) shown.showPopover();
  clearTimeout(timer);
  timer = setTimeout(() => shown.hidePopover(), 6000);
}
