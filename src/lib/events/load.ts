import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicSupabaseEnv } from "@/lib/supabase/env";
import { CODE_PATTERN, type EventPageData, type JoinState, type PosterColor } from "./types";

export const EVENT_PHOTOS = "event-photos";

/** Public URL of an event photo (the bucket is public by URL, files have random names). */
export function eventPhotoUrl(path: string): string {
  return `${publicSupabaseEnv().url}/storage/v1/object/public/${EVENT_PHOTOS}/${path}`;
}

const EVENT_COLUMNS =
  "id, code, status, title, starts_at, area, hosted_by, description, what_to_expect, who_for, price_paise, poster_color, cover_path, photo_paths";

/**
 * How the page is being looked at:
 * - "viewer": the real guest page; the venue shows only if RLS lets this viewer read it.
 * - "preview-guest": the host's preview as a guest; venue dropped here, on the server.
 * - "preview-in": the host's preview as someone who is in; venue shown.
 */
export type ViewAs = "viewer" | "preview-guest" | "preview-in";

type Where = { code: string } | { id: string };

/**
 * The one loader for the guest page and the host's preview. Always the viewer's own
 * session (never the service role), so drafts and private details follow RLS.
 */
export async function loadEventPage(client: SupabaseClient, where: Where, viewAs: ViewAs): Promise<EventPageData | null> {
  if ("code" in where && !CODE_PATTERN.test(where.code)) return null;
  const query = client.from("events").select(EVENT_COLUMNS);
  const { data: e } = await ("code" in where ? query.eq("code", where.code) : query.eq("id", where.id)).maybeSingle();
  if (!e) return null;

  const {
    data: { user },
  } = await client.auth.getUser();

  let venue: EventPageData["venue"] = null;
  if (viewAs !== "preview-guest") {
    const { data: p } = await client.from("event_private").select("venue_name, address").eq("event_id", e.id).maybeSingle();
    if (p) venue = { name: p.venue_name, address: p.address };
  }

  let join: JoinState;
  if (viewAs === "preview-guest") join = "signed-in";
  else if (viewAs === "preview-in") join = "in";
  else if (!user) join = "signed-out";
  else {
    const { data: r } = await client
      .from("requests")
      .select("status")
      .eq("event_id", e.id)
      .eq("user_id", user.id)
      .maybeSingle();
    join = r?.status === "in" ? "in" : "signed-in";
  }

  return {
    id: e.id,
    code: e.code,
    status: e.status,
    title: e.title,
    startsAt: e.starts_at,
    area: e.area,
    hostedBy: e.hosted_by,
    description: e.description,
    whatToExpect: e.what_to_expect,
    whoFor: e.who_for,
    pricePaise: e.price_paise,
    posterColor: (e.poster_color ?? "lilac") as PosterColor,
    coverUrl: e.cover_path ? eventPhotoUrl(e.cover_path) : null,
    photoUrls: ((e.photo_paths as string[] | null) ?? []).map(eventPhotoUrl),
    venue,
    join,
  };
}
