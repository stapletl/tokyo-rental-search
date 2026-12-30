// Loads the 3D code when somebody first asks for it, and starts it again if the browser took the graphics away.
import { useSyncExternalStore } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import type { PlanModel } from "~/domain/plans/index.ts";
import type { Words } from "~/i18n/index.ts";

/** One picture of a home: which view it is, and the canvas it is drawn on. */
export interface Photo {
  k: string;
  n: number;
  canvas: HTMLCanvasElement;
}
/** A room that has a photo, with its name in full and as short as a small phone needs it. */
export interface Room {
  k: string;
  name: string;
  short: string;
}
/** What the 3D view starts from: the direction of a photo from outside, or a room and all that one can go to from there. Without either it turns by itself. */
export type From = string | { room: string; rooms: Room[] } | undefined;
/** The window made by view3d.js. */
interface View {
  box: HTMLDialogElement;
  stage: { lost: boolean };
  readonly open: string | null;
  show(id: string, from: From): void;
  shut(): void;
  photos(id: string, onPhoto: (album: Photo[], one?: Photo) => void): void;
  stopPhotos(): void;
  remove(): void;
}
export interface ViewerSource {
  model(id: string): PlanModel;
  home(id: string): Listing;
  words: Words["viewer"] & Pick<Words["format"], "size">;
  title(id: string): { name: string; price: string; sub: string; note: string };
  onDetails(id: string): void;
  /** The view has closed, or its graphics came back: pictures can be drawn again. */
  onFree(): void;
}

/** Graphics that do not come back by themselves in this time are started afresh. */
const PATIENCE = 4000;

let unavailable = false;
const watchers = new Set<() => void>();
function giveUp() {
  unavailable = true;
  for (const watch of watchers) watch();
}
/** True once this browser has shown that it can't draw in 3D. */
export function useNo3D() {
  return useSyncExternalStore(
    (watch) => {
      watchers.add(watch);
      return () => watchers.delete(watch);
    },
    () => unavailable,
    () => false,
  );
}

// The server never draws in 3D, so this code is left out of the Worker.
const load = () => (import.meta.env.SSR ? Promise.reject(new Error("no 3D on the server")) : import("./view3d.js"));
let preloaded = false;
/** Fetches the 3D code quietly as soon as someone reaches for a home, so that it opens at once. */
export function preloadViewer() {
  if (preloaded || unavailable) return;
  preloaded = true;
  load().catch(() => {
    preloaded = false;
  });
}

export class Viewer {
  private view: Promise<View> | null = null;
  private source: ViewerSource;
  constructor(source: ViewerSource) {
    this.source = source;
    if (!window.WebGL2RenderingContext) giveUp();
  }

  private async start(): Promise<View> {
    try {
      const { create3D } = await load();
      const view = create3D(this.source) as unknown as View;
      for (const event of ["left", "again"]) view.box.addEventListener(event, () => this.source.onFree());
      view.box.addEventListener("lost", () =>
        setTimeout(() => {
          if (!view.stage.lost || view.open) return;
          this.drop(view);
          this.source.onFree();
        }, PATIENCE),
      );
      return view;
    } catch (error) {
      this.view = null;
      if ((error as { no3d?: boolean }).no3d) giveUp();
      throw error;
    }
  }
  private drop(view: View) {
    view.remove();
    this.view = null;
  }
  get(): Promise<View> {
    this.view ??= this.start();
    return this.view;
  }

  /** Opens the 3D view, unless `stillWanted` says the person has moved on while it loaded. Calls `onLeft` when it closes. */
  async show(id: string, from: From, stillWanted: () => boolean, onLeft: () => void) {
    let view = await this.get();
    if (view.stage.lost) {
      this.drop(view);
      view = await this.get();
    }
    if (!stillWanted()) return null;
    view.show(id, from);
    view.box.addEventListener("left", onLeft, { once: true });
    return view;
  }
  async photos(id: string, onPhoto: (photo: Photo) => void) {
    const view = await this.get();
    view.photos(id, (album, one) => {
      for (const photo of one ? [one] : album) if (photo.n) onPhoto(photo);
    });
  }
  stopPhotos() {
    this.view?.then(
      (view) => view.stopPhotos(),
      () => {},
    );
  }
}
