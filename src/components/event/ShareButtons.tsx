"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics/client";

/** Copy link, plus the phone's share sheet where the browser has one. */
export function ShareButtons({ url, title, eventId }: { url: string; title: string; eventId: string }) {
  const [copied, setCopied] = useState(false);
  // Read after mount: the server can't know, and reading it during render broke hydration.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);
  return (
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            track("share_link_copied", { event: eventId });
          } catch {
            setCopied(false);
          }
        }}
        className="pill-button bg-sun text-ink-on-sun"
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
      {canShare ? (
        <button
          type="button"
          onClick={() => navigator.share({ title, url }).catch(() => undefined)}
          className="pill-button border-2 border-moon-muted text-moon"
        >
          Share
        </button>
      ) : null}
      <span role="status" className="sr-only">
        {copied ? "Link copied" : ""}
      </span>
    </div>
  );
}
