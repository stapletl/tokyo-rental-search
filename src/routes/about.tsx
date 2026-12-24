import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "~/features/about/AboutPage.tsx";

/** What this demo is and how it was made. */
export const Route = createFileRoute("/about")({ component: AboutPage });
