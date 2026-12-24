import { createFileRoute } from "@tanstack/react-router";
import { StaffPage } from "~/features/staff/StaffPage.tsx";

/** How an agency could work from one chat app, connected over MCP, in Japanese. */
export const Route = createFileRoute("/ja/staff")({ component: StaffPage });
