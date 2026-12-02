import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicSupabaseEnv } from "@/lib/supabase/env";
import QRCode from "qrcode";
import { CODE_PATTERN, type EventPageData, type Guest, type JoinState, type PosterColor } from "./types";
import { upiLink, upiNote } from "./upi";

export const EVENT_PHOTOS = "event-photos";

/** Public URL of an event photo (the bucket is public by URL, files have random names). */
export function eventPhotoUrl(path: string): string {
  return `${publicSupabaseEnv().url}/storage/v1/object/public/${EVENT_PHOTOS}/${path}`;
}

const EVENT_COLUMNS =
  "id, code, status, title, starts_at, area, hosted_by, description, what_to_expect, who_for, price_paise, poster_color, cover_path, photo_paths, capacity, spots_taken, custom_question";

/** Avatars go through a stable route, so markup doesn't change with each signed URL. */
export function avatarUrl(userId: string): string {
  return `/avatars/${userId}`;
}

/** Everyone who is in, as this viewer may see them (blocked people never appear). */
async function loadGuests(client: SupabaseClient, eventId: string): Promise<Guest[]> {
  const { data } = await client
    .from("event_guests")
    .select("user_id, name, hook, photo_path")
    .eq("event_id", eventId)
    .order("name", { ascending: true });
  return (data ?? []).map((g) => ({
    userId: g.user_id as string,
    name: (g.name as string | null) ?? "Someone",
    hook: (g.hook as string | null) ?? null,
    photoUrl: g.photo_path ? avatarUrl(g.user_id as string) : null,
  }));
}

/** The Pay state: the host's UPI ID, the price, a UPI link with a note naming the guest, a QR. */
async function payState(
  client: SupabaseClient,
  e: { id: string; title: string; hosted_by: string | null; price_paise: number; custom_question: string | null },
  viewerId: string,
): Promise<JoinState> {
  const [{ data: pay }, { data: me }] = await Promise.all([
    client.from("event_payment_details").select("upi_id").eq("event_id", e.id).maybeSingle(),
    client.from("profiles").select("name").eq("user_id", viewerId).maybeSingle(),
  ]);
  if (!pay?.upi_id) return { kind: "free", question: e.custom_question };
  const link = upiLink({
    upiId: pay.upi_id,
    payee: e.hosted_by ?? "huco host",
    pricePaise: e.price_paise,
    note: upiNote(e.title, (me?.name as string | null) ?? null),
  });
  const qrSvg = await QRCode.toString(link, { type: "svg", margin: 1, color: { dark: "#160F2B", light: "#F6F1FF" } });
  return { kind: "pay", upiId: pay.upi_id, pricePaise: e.price_paise, link, qrSvg, question: e.custom_question };
}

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

  const started = e.starts_at !== null && Date.parse(e.starts_at) <= Date.now();
  const full = e.capacity !== null && e.spots_taken >= e.capacity;
  const open = (): Promise<JoinState> =>
    e.price_paise > 0 && user ? payState(client, e, user.id) : Promise.resolve({ kind: "free", question: e.custom_question });

  let join: JoinState;
  if (viewAs === "preview-in") {
    join = { kind: "in", guests: await loadGuests(client, e.id) };
  } else if (viewAs === "preview-guest") {
    // A signed-in guest who hasn't requested yet; the note in the UPI link carries the
    // viewer's own first name (the one allowed difference from a guest's view).
    join = started ? { kind: "past" } : full ? { kind: "full" } : await open();
  } else if (!user) {
    join = started ? { kind: "past" } : full ? { kind: "full" } : { kind: "signed-out" };
  } else {
    const [{ data: hostRow }, { data: r }] = await Promise.all([
      client.from("community_members").select("role").eq("user_id", user.id).in("role", ["host", "cohost"]).eq(
        "community_id",
        (await client.from("events").select("community_id").eq("id", e.id).single()).data?.community_id ?? "",
      ),
      client.from("requests").select("status").eq("event_id", e.id).eq("user_id", user.id).maybeSingle(),
    ]);
    const roles = (hostRow ?? []).map((h) => h.role as string);
    if (roles.includes("host")) join = { kind: "host", manageUrl: `/host/events/${e.id}` };
    // Cohosts are paused for 12 Dec: no host pages for them (QA round 1, B8).
    else if (roles.includes("cohost")) join = { kind: "cohost" };
    else if (r?.status === "in") join = { kind: "in", guests: await loadGuests(client, e.id) };
    else if (r?.status === "declined") join = { kind: "declined" };
    else if (r) join = { kind: "requested" };
    else if (started) join = { kind: "past" };
    else if (full) join = { kind: "full" };
    else join = await open();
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
