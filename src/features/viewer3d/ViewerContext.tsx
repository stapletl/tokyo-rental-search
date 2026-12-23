import { createContext, useContext } from "react";
import type { Viewer } from "./viewer.ts";

/** `round` goes up whenever pictures that were interrupted should be drawn again. */
export const ViewerContext = createContext<{ viewer(): Viewer; round: number } | null>(null);
export function useViewer() {
  const context = useContext(ViewerContext);
  if (!context) throw new Error("useViewer needs a ViewerContext around it");
  return context;
}
