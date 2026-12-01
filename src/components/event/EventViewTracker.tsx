"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics/client";

/** One event_page_viewed per visit to a guest page (never from the host's preview). */
export function EventViewTracker({ eventId }: { eventId: string }) {
  useEffect(() => {
    track("event_page_viewed", { event: eventId });
  }, [eventId]);
  return null;
}
