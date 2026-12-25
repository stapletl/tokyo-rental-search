/** A choice that the browser keeps, so that the next page and the other tabs have it as well. */
export interface Choice<T extends string> {
  /** What was chosen, or null while nobody has. */
  get(): T | null;
  /** Null forgets the choice. */
  set(value: T | null): void;
  /** Calls back after each change. Returns a function that ends it. */
  watch(changed: () => void): () => void;
}

export function keptChoice<T extends string>(key: string, options: readonly T[]): Choice<T> {
  let now: T | null | undefined;
  const watchers = new Set<() => void>();
  function kept(): T | null {
    try {
      const value = localStorage.getItem(key);
      return options.find((option) => option === value) ?? null;
    } catch {
      return now ?? null; // storage can be switched off; then a choice lasts as long as the page
    }
  }
  function change(value: T | null) {
    if (value === now) return;
    now = value;
    for (const changed of watchers) changed();
  }
  if (typeof window !== "undefined") {
    addEventListener("storage", () => change(kept()));
    // Back can bring a page out of memory just as it was, from before the choice.
    addEventListener("pageshow", (e) => e.persisted && change(kept()));
  }
  return {
    get() {
      if (now === undefined) now = kept();
      return now;
    },
    set(value) {
      change(value);
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      } catch {}
    },
    watch(changed) {
      watchers.add(changed);
      return () => watchers.delete(changed);
    },
  };
}
