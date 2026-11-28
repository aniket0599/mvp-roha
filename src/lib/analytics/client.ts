import type { AnalyticsEventName, AnalyticsProps } from "./events";

/** Send an analytics event from the browser. Fire-and-forget; never throws. */
export function track(name: AnalyticsEventName, props: AnalyticsProps = {}): void {
  try {
    const body = JSON.stringify({ name, props });
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true });
  } catch {
    // Analytics must never break the app.
  }
}
