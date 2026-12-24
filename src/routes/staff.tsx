import { createFileRoute } from "@tanstack/react-router";
import { StaffPage } from "~/features/staff/StaffPage.tsx";

/** How an agency could work from one chat app, connected over MCP. */
export const Route = createFileRoute("/staff")({ component: StaffPage });
