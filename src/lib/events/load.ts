import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicSupabaseEnv } from "@/lib/supabase/env";
import QRCode from "qrcode";
import { CODE_PATTERN, type EventPageData, type Guest, type HostCard, type JoinState, type PayDetails, type PosterColor } from "./types";
import { upiLink, upiNote } from "./upi";

export const EVENT_PHOTOS = "event-photos";

/** Public URL of an event photo (the bucket is public by URL, files have random names). */
export function eventPhotoUrl(path: string): string {
  return `${publicSupabaseEnv().url}/storage/v1/object/public/${EVENT_PHOTOS}/${path}`;
}

const EVENT_COLUMNS =
  "id, code, status, community_id, created_by, title, starts_at, area, hosted_by, description, what_to_expect, who_for, price_paise, poster_color, cover_path, photo_paths, capacity, spots_taken, custom_question";

/** Avatars go through a stable route, so markup doesn't change with each signed URL. */
export function avatarUrl(userId: string): string {
  return `/avatars/${userId}`;
}

/** Everyone who is in, as this viewer may see them (blocked people never appear). */
async function loadGuests(client: SupabaseClient, eventId: string): Promise<Guest[]> {
  const { data } = await client
    .from("event_guests")
    .select("user_id, name, hook, weekends, photo_path")
    .eq("event_id", eventId)
    .order("name", { ascending: true });
  return (data ?? []).map((g) => ({
    userId: g.user_id as string,
    name: (g.name as string | null) ?? "Someone",
    hook: (g.hook as string | null) ?? null,
    weekends: (g.weekends as string | null) ?? null,
    photoUrl: g.photo_path ? avatarUrl(g.user_id as string) : null,
  }));
}

/**
 * The event's host card, from the public host_profiles view: the host who created the event,
 * or the community's host. Null if they aren't a verified host.
 */
async function loadHost(client: SupabaseClient, e: { created_by: string | null; community_id: string }): Promise<HostCard | null> {
  let hostId = e.created_by;
  if (!hostId) {
    const { data } = await client.from("communities").select("owner_id").eq("id", e.community_id).maybeSingle();
    hostId = (data?.owner_id as string | null) ?? null;
  }
  if (!hostId) return null;
  const { data: h } = await client.from("host_profiles").select("user_id, name, pitch, instagram, photo_path").eq("user_id", hostId).maybeSingle();
  if (!h) return null;
  return {
    userId: h.user_id as string,
    name: (h.name as string | null) ?? "Your host",
    pitch: (h.pitch as string | null) ?? null,
    instagram: (h.instagram as string | null) ?? null,
    photoUrl: h.photo_path ? avatarUrl(h.user_id as string) : null,
    profileUrl: `/hosts/${h.user_id}`,
  };
}

/** Pay details for an approved guest: the UPI ID (readable only now), the price, a link, a QR. */
async function payDetails(
  client: SupabaseClient,
  e: { id: string; title: string; hosted_by: string | null; price_paise: number },
  requestId: string,
  viewerId: string,
): Promise<PayDetails | null> {
  const [{ data: pay }, { data: me }] = await Promise.all([
    client.from("event_payment_details").select("upi_id").eq("event_id", e.id).maybeSingle(),
    client.from("profiles").select("name").eq("user_id", viewerId).maybeSingle(),
  ]);
  if (!pay?.upi_id) return null;
  const link = upiLink({
    upiId: pay.upi_id,
    payee: e.hosted_by ?? "huco host",
    pricePaise: e.price_paise,
    note: upiNote(e.title, (me?.name as string | null) ?? null),
  });
  const qrSvg = await QRCode.toString(link, { type: "svg", margin: 1, color: { dark: "#160F2B", light: "#F6F1FF" } });
  return { requestId, upiId: pay.upi_id, pricePaise: e.price_paise, link, qrSvg };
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
  const paid = e.price_paise > 0;
  const requestForm = (needsSocial: boolean): Extract<JoinState, { kind: "request" }> => ({ kind: "request", paid, question: e.custom_question, needsSocial });

  let join: JoinState;
  if (viewAs === "preview-in") {
    join = { kind: "in", guests: await loadGuests(client, e.id) };
  } else if (viewAs === "preview-guest") {
    // A new signed-in guest who hasn't requested yet: on a paid event they're asked for a link.
    join = started ? { kind: "past" } : full ? { kind: "full" } : requestForm(paid);
  } else if (!user) {
    join = started ? { kind: "past" } : full ? { kind: "full" } : { kind: "signed-out" };
  } else {
    const [{ data: hostRow }, { data: r }] = await Promise.all([
      client.from("community_members").select("role").eq("user_id", user.id).in("role", ["host", "cohost"]).eq("community_id", e.community_id),
      client.from("requests").select("id, status").eq("event_id", e.id).eq("user_id", user.id).maybeSingle(),
    ]);
    const roles = (hostRow ?? []).map((h) => h.role as string);
    const status = r?.status as string | undefined;
    if (roles.includes("host")) join = { kind: "host", manageUrl: `/host/events/${e.id}` };
    // Cohosts are paused for 12 Dec: no host pages for them (QA round 1, B8).
    else if (roles.includes("cohost")) join = { kind: "cohost" };
    else if (status === "in") join = { kind: "in", guests: await loadGuests(client, e.id) };
    else if (status === "declined") join = { kind: "declined" };
    else if (status === "released") join = { kind: "released" };
    else if (status === "payment_submitted") join = { kind: "payment-submitted", requestId: r!.id as string };
    else if (status === "approved_unpaid") {
      const pay = await payDetails(client, e, r!.id as string, user.id);
      join = pay ? { kind: "approved", pay } : { kind: "requested" };
    } else if (r) join = { kind: "requested" };
    else if (started) join = { kind: "past" };
    else if (full) join = { kind: "full" };
    // Birthday and interests come before any request (sprint 07); the database checks too.
    else if ((await client.rpc("details_state")).data !== "done") join = { ...requestForm(false), needsDetails: true };
    else if (!paid) join = requestForm(false);
    else {
      const { data: links } = await client.from("member_contacts").select("instagram, linkedin").eq("user_id", user.id).maybeSingle();
      join = requestForm(!links?.instagram && !links?.linkedin);
    }
  }

  const host = await loadHost(client, e);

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
    host,
    join,
  };
}
