"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/analytics/client";

// Module-level, so React's dev-mode double effects and remounts log a path once.
let lastTracked: string | null = null;

/** One page_viewed event per route the person lands on. */
export function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname === lastTracked) return;
    lastTracked = pathname;
    track("page_viewed", { path: pathname });
  }, [pathname]);
  return null;
}
