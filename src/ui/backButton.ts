// The Back button closes whatever is on top instead of leaving the page.
// One extra step in the browser's history stands for "something is open".
import type { RouterHistory } from "@tanstack/react-router";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

declare module "@tanstack/history" {
  interface HistoryState {
    over?: boolean;
  }
}

type Close = () => void;

class BackButton {
  private readonly open: Close[] = [];
  private readonly visits = new Set<() => void>();
  private readonly history: RouterHistory;
  /** The address when the first thing was opened. */
  private below = "";
  /** A step back that this code asked for itself. */
  private leaving = false;

  constructor(history: RouterHistory) {
    this.history = history;
    history.subscribe(({ action }) => {
      if (action.type === "PUSH" || action.type === "REPLACE") return;
      if (this.leaving) {
        this.leaving = false;
        this.settle();
      } else if (this.open.length) this.open.at(-1)?.();
      else for (const visit of this.visits) visit();
    });
  }

  private get isOver() {
    return !!this.history.location.state.over;
  }

  /** Makes the history match: one step more while something is open. */
  private match = () => {
    const { href } = this.history.location;
    if (this.leaving || !!this.open.length === this.isOver) return;
    if (this.open.length) {
      this.below = href;
      this.history.push(href, { over: true });
    } else if (href === this.below) {
      this.leaving = true;
      this.history.back();
    } else this.history.replace(href, { over: false });
  };

  /** Waits a moment after something closes, because another window often opens at the same time. */
  private settle() {
    setTimeout(this.match);
  }

  add(close: Close) {
    this.open.push(close);
    // At once: on a busy phone, a quick Back could otherwise come first and leave the page.
    this.match();
    return () => {
      this.open.splice(this.open.indexOf(close), 1);
      this.settle();
    };
  }

  onVisit(visit: () => void) {
    this.visits.add(visit);
    return () => {
      this.visits.delete(visit);
    };
  }
}

const buttons = new WeakMap<RouterHistory, BackButton>();
export function backButton(history: RouterHistory) {
  let button = buttons.get(history);
  if (!button) {
    button = new BackButton(history);
    buttons.set(history, button);
  }
  return button;
}

/** While `open`, Back calls `close`. */
export function useCloseOnBack(open: boolean, close: Close) {
  const { history } = useRouter();
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => (open ? backButton(history).add(() => latest.current()) : undefined), [open, history]);
}
