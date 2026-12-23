import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/ask")({
  server: {
    handlers: {
      // Loaded on the first request, so that opening the page does not wait for the Claude code.
      POST: async ({ request }) => (await import("~/server/ask/handler.ts")).handleAsk(request),
    },
  },
});
