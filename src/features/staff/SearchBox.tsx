import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { StaffWords } from "~/i18n/en/staff.ts";
import { useDismiss } from "~/ui/useDismiss.ts";
import { type ChatApp, search } from "./chatApp.ts";
import { Glyph } from "./Glyph.tsx";
import type { View } from "./scenes.ts";

/** The app's own search, over the projects and chats of whoever is signed in. */
export function SearchBox({ app, words, onOpen, onClose }: { app: ChatApp; words: StaffWords; onOpen(view: View): void; onClose(): void }) {
  const { day } = words;
  const [request, setRequest] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  useDismiss(box, true, onClose);
  const hits = search(words, app, request);

  /** The arrow keys go from the field through the list. Return in the field takes the first. */
  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === "Enter" && event.target === field.current && !event.nativeEvent.isComposing && hits.length) {
      event.preventDefault();
      onOpen(hits[0].view);
    }
    if (!step) return;
    event.preventDefault();
    const stops = [...(box.current?.querySelectorAll<HTMLElement>("input, li button") ?? [])];
    stops[Math.min(stops.length - 1, Math.max(0, stops.indexOf(document.activeElement as HTMLElement) + step))]?.focus();
  }

  return (
    <div className="finder">
      <div role="dialog" aria-label={day.search} ref={box} onKeyDown={onKeyDown}>
        <label>
          <Glyph name="search" />
          <input
            ref={field}
            type="text"
            enterKeyHint="search"
            value={request}
            placeholder={day.searchFor}
            aria-label={day.searchFor}
            onChange={(e) => setRequest(e.target.value)}
          />
        </label>
        {hits.length ? (
          <ul>
            {hits.map(({ view, title, note }) => (
              <li key={title}>
                <button type="button" onClick={() => onOpen(view)}>
                  <Glyph name={view.kind === "chat" ? "requests" : "projects"} /> <span>{title}</span> <small>{note}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status">{day.nothing(request.trim())}</p>
        )}
      </div>
    </div>
  );
}
