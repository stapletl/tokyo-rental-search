import { useRouterState } from "@tanstack/react-router";
import { localeOf } from "./locale.ts";

export const useLocale = () => useRouterState({ select: (s) => localeOf(s.location.pathname) });
