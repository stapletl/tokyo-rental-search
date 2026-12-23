import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  // The page scrolls itself: a new search goes to the results, a new order to its first home.
  return createRouter({ routeTree, scrollRestoration: () => false, defaultPreload: "intent" });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
