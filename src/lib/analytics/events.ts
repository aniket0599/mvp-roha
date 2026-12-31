/** Every analytics event name huco records. /api/events rejects anything else. */
export const ANALYTICS_EVENTS = [
  "page_viewed",
  "tab_switched",
  "sign_in_link_requested",
  "sign_in_google_started",
  "signed_in",
  "signed_out",
  "adult_confirmed",
  "adult_declined",
  "profile_completed",
  "profile_updated",
  "photo_uploaded",
  "event_draft_saved",
  "event_published",
  "event_updated",
  "event_preview_viewed",
  "share_link_copied",
  "event_page_viewed",
  "pay_started",
  "upi_copied",
  "request_sent",
  "request_approved",
  "request_declined",
  "payment_submitted",
  "payment_confirmed",
  "seat_released",
  "socials_saved",
  "host_profile_viewed",
  "interest_selected",
  "guest_marked_came",
  "guest_mark_removed",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

/** Small, flat properties: ids, fixed words and booleans. No personal data. */
export type AnalyticsProps = Record<string, string | boolean>;

export interface AnalyticsEvent {
  name: AnalyticsEventName;
  userId: string | null;
  props: AnalyticsProps;
}

export function isAnalyticsEventName(value: unknown): value is AnalyticsEventName {
  return typeof value === "string" && (ANALYTICS_EVENTS as readonly string[]).includes(value);
}

export const MAX_BODY_BYTES = 2048;
const MAX_PROPS = 8;
const MAX_PROP_LENGTH = 200;

/**
 * Parse an /api/events body. Returns null for anything malformed. Any user id in
 * the body is ignored: the server decides who the event belongs to.
 */
export function parseAnalyticsBody(raw: string): { name: AnalyticsEventName; props: AnalyticsProps } | null {
  if (raw.length === 0 || new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return null;
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const { name, props } = body as { name?: unknown; props?: unknown };
  if (!isAnalyticsEventName(name)) return null;

  const clean: AnalyticsProps = {};
  if (props !== undefined) {
    if (typeof props !== "object" || props === null || Array.isArray(props)) return null;
    const entries = Object.entries(props);
    if (entries.length > MAX_PROPS) return null;
    for (const [key, value] of entries) {
      if (!/^[a-z_]{1,40}$/.test(key)) return null;
      if (typeof value === "boolean") {
        clean[key] = value;
        continue;
      }
      if (typeof value !== "string" || value.length > MAX_PROP_LENGTH) return null;
      clean[key] = value;
    }
  }
  return { name, props: clean };
}
