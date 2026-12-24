import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "~/features/about/AboutPage.tsx";

/** What this demo is and how it was made, in Japanese. */
export const Route = createFileRoute("/ja/about")({ component: AboutPage });
