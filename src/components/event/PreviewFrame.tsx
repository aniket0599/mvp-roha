"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics/client";

/**
 * Wraps the guest page in the host's preview: links and buttons inside do nothing, so the
 * markup stays identical to the real page while tapping Join can't navigate or write.
 */
export function PreviewFrame({ eventId, children }: { eventId: string; children: React.ReactNode }) {
  useEffect(() => {
    track("event_preview_viewed", { event: eventId });
  }, [eventId]);
  return (
    <div
      onClickCapture={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest("a, button, label")) {
          // Stop it here: no navigation, no copy, no upload, no request from the preview.
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onSubmitCapture={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {children}
    </div>
  );
}
