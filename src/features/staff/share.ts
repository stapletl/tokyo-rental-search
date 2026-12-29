import { toast } from "~/ui/toast.ts";

/** Shares the page with the system's own menu for it. A browser that has none, as Firefox on a computer, copies the link. */
export async function sharePage(said: { copied: string; notCopied: string }) {
  const url = location.origin + location.pathname;
  if (navigator.share)
    try {
      return await navigator.share({ title: document.title, url });
    } catch (error) {
      // Closed without choosing anything, or pressed again while the menu is open
      if (["AbortError", "InvalidStateError"].includes((error as Error).name)) return;
    }
  try {
    await navigator.clipboard.writeText(url);
    toast(said.copied);
  } catch {
    toast(said.notCopied);
  }
}
