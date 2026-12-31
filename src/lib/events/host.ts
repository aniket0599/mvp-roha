import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toIndiaInputs } from "./time";
import { eventPhotoUrl } from "./load";
import type { EventInput } from "./validate";
import type { PosterColor } from "./types";

/** Communities where this person hosts (role `host`). */
export async function hostCommunityIds(client: SupabaseClient, userId: string): Promise<string[]> {
  const { data } = await client.from("community_members").select("community_id").eq("user_id", userId).eq("role", "host");
  return (data ?? []).map((r) => r.community_id as string);
}

export interface HostEvent {
  id: string;
  code: string;
  createdBy: string | null;
  status: "draft" | "published" | "cancelled";
  input: EventInput;
  coverUrl: string | null;
  photoUrls: string[];
  hasRequests: boolean;
  going: number;
}

/** An event this host may edit, with everything the form needs; null if not theirs. */
export async function loadHostEvent(client: SupabaseClient, userId: string, id: string): Promise<HostEvent | null> {
  const communities = await hostCommunityIds(client, userId);
  if (communities.length === 0) return null;
  const { data: e } = await client
    .from("events")
    .select(
      "id, code, created_by, status, community_id, title, starts_at, area, hosted_by, description, what_to_expect, who_for, price_paise, capacity, approval, custom_question, poster_color, cover_path, photo_paths",
    )
    .eq("id", id)
    .in("community_id", communities)
    .maybeSingle();
  if (!e) return null;
  const [{ data: p }, { data: pay }, { data: reqs }] = await Promise.all([
    client.from("event_private").select("venue_name, address").eq("event_id", id).maybeSingle(),
    client.from("event_payment_details").select("upi_id").eq("event_id", id).maybeSingle(),
    client.from("requests").select("status").eq("event_id", id),
  ]);
  const when = e.starts_at ? toIndiaInputs(e.starts_at) : { date: "", time: "" };
  const photos = (e.photo_paths as string[] | null) ?? [];
  return {
    id: e.id,
    code: e.code,
    createdBy: e.created_by,
    status: e.status,
    hasRequests: (reqs ?? []).length > 0,
    going: (reqs ?? []).filter((r) => r.status === "in").length,
    coverUrl: e.cover_path ? eventPhotoUrl(e.cover_path) : null,
    photoUrls: photos.map(eventPhotoUrl),
    input: {
      id: e.id,
      title: e.title ?? "",
      date: when.date,
      time: when.time,
      area: e.area ?? "",
      venueName: p?.venue_name ?? "",
      address: p?.address ?? "",
      hostedBy: e.hosted_by ?? "",
      description: e.description ?? "",
      whatToExpect: e.what_to_expect ?? "",
      whoFor: e.who_for ?? "",
      priceRupees: e.price_paise ? String(e.price_paise / 100) : "",
      upiId: pay?.upi_id ?? "",
      capacity: e.capacity ? String(e.capacity) : "",
      approval: e.approval !== "auto",
      customQuestion: e.custom_question ?? "",
      posterColor: (e.poster_color ?? "lilac") as PosterColor,
      coverPath: e.cover_path,
      photoPaths: photos,
    },
  };
}

export interface DashboardEvent {
  id: string;
  code: string;
  title: string;
  status: "draft" | "published" | "cancelled";
  startsAt: string | null;
  posterColor: PosterColor;
  coverUrl: string | null;
  pricePaise: number;
  capacity: number | null;
  waiting: number;
  toCheck: number;
  going: number;
}

/** The host's events: upcoming and drafts first (soonest first), then past (latest first). */
export async function loadDashboard(client: SupabaseClient, userId: string): Promise<DashboardEvent[]> {
  const communities = await hostCommunityIds(client, userId);
  if (communities.length === 0) return [];
  const { data: events } = await client
    .from("events")
    .select("id, code, title, status, starts_at, poster_color, cover_path, price_paise, capacity")
    .in("community_id", communities);
  const ids = (events ?? []).map((e) => e.id as string);
  const { data: reqs } = ids.length ? await client.from("requests").select("event_id, status").in("event_id", ids) : { data: [] };
  const now = Date.now();
  const rows: DashboardEvent[] = (events ?? []).map((e) => ({
    id: e.id,
    code: e.code,
    title: e.title,
    status: e.status,
    startsAt: e.starts_at,
    posterColor: (e.poster_color ?? "lilac") as PosterColor,
    coverUrl: e.cover_path ? eventPhotoUrl(e.cover_path) : null,
    pricePaise: e.price_paise,
    capacity: e.capacity,
    waiting: (reqs ?? []).filter((r) => r.event_id === e.id && r.status === "requested").length,
    toCheck: (reqs ?? []).filter((r) => r.event_id === e.id && r.status === "payment_submitted").length,
    going: (reqs ?? []).filter((r) => r.event_id === e.id && r.status === "in").length,
  }));
  const isPast = (r: DashboardEvent) => r.status !== "draft" && r.startsAt !== null && Date.parse(r.startsAt) < now;
  const time = (r: DashboardEvent) => (r.startsAt ? Date.parse(r.startsAt) : Number.MAX_SAFE_INTEGER);
  return [
    ...rows.filter((r) => !isPast(r)).sort((a, b) => time(a) - time(b)),
    ...rows.filter(isPast).sort((a, b) => time(b) - time(a)),
  ];
}

export type GuestStatus = "requested" | "approved_unpaid" | "payment_submitted" | "in" | "declined" | "released";

export interface RequestRow {
  id: string;
  status: GuestStatus;
  name: string;
  /** The one-line pitch. */
  hook: string | null;
  weekends: string | null;
  photoUrl: string | null;
  answer: string | null;
  /** The guest's social links, readable only by this event's host (requester_links). */
  instagram: string | null;
  linkedin: string | null;
  amountPaise: number | null;
  reference: string | null;
  /** A signed URL (1 hour) to the payment screenshot, for the host only. */
  screenshotUrl: string | null;
  approvedAt: string | null;
  createdAt: string;
  /** The host marked that this guest came (check_ins). */
  came: boolean;
}

export interface GuestGroups {
  requests: RequestRow[];
  awaitingPayment: RequestRow[];
  paymentToCheck: RequestRow[];
  in: RequestRow[];
  /** Declined or released: history, shown collapsed. */
  closed: RequestRow[];
}

/** Everyone who holds or wants a seat, grouped by status (newest first), with what the host needs to decide. */
export async function loadRequests(client: SupabaseClient, eventId: string): Promise<GuestGroups> {
  const empty: GuestGroups = { requests: [], awaitingPayment: [], paymentToCheck: [], in: [], closed: [] };
  const { data: reqs } = await client
    .from("requests")
    .select("id, user_id, status, answer, approved_at, created_at")
    .eq("event_id", eventId)
    .in("status", ["requested", "approved_unpaid", "payment_submitted", "in", "declined", "released"])
    .order("created_at", { ascending: false });
  const list = reqs ?? [];
  if (list.length === 0) return empty;
  const userIds = list.map((r) => r.user_id as string);
  const [{ data: profiles }, { data: payments }, { data: links }, { data: marks }] = await Promise.all([
    client.from("profiles").select("user_id, name, hook, weekends, photo_path").in("user_id", userIds),
    client.from("payments").select("request_id, amount_paise, upi_reference, screenshot_path").in("request_id", list.map((r) => r.id)),
    client.from("requester_links").select("user_id, instagram, linkedin").in("user_id", userIds),
    client.from("check_ins").select("user_id").eq("event_id", eventId),
  ]);
  const came = new Set((marks ?? []).map((m) => m.user_id as string));
  const signed = new Map<string, string>();
  const paths = (profiles ?? []).map((p) => p.photo_path).filter(Boolean) as string[];
  if (paths.length) {
    const { data } = await client.storage.from("avatars").createSignedUrls(paths, 3600);
    (data ?? []).forEach((d) => d.path && d.signedUrl && signed.set(d.path, d.signedUrl));
  }
  const shots = new Map<string, string>();
  const shotPaths = (payments ?? []).map((p) => p.screenshot_path).filter(Boolean) as string[];
  if (shotPaths.length) {
    const { data } = await client.storage.from("payment-proofs").createSignedUrls(shotPaths, 3600);
    (data ?? []).forEach((d) => d.path && d.signedUrl && shots.set(d.path, d.signedUrl));
  }
  const rows: RequestRow[] = list.map((r) => {
    const p = (profiles ?? []).find((x) => x.user_id === r.user_id);
    const pay = (payments ?? []).find((x) => x.request_id === r.id);
    const l = (links ?? []).find((x) => x.user_id === r.user_id);
    return {
      id: r.id as string,
      status: r.status as GuestStatus,
      name: (p?.name as string | null) ?? "Someone",
      hook: (p?.hook as string | null) ?? null,
      weekends: (p?.weekends as string | null) ?? null,
      photoUrl: p?.photo_path ? signed.get(p.photo_path) ?? null : null,
      answer: (r.answer as string | null) ?? null,
      instagram: (l?.instagram as string | null) ?? null,
      linkedin: (l?.linkedin as string | null) ?? null,
      amountPaise: (pay?.amount_paise as number | undefined) ?? null,
      reference: (pay?.upi_reference as string | null) ?? null,
      screenshotUrl: pay?.screenshot_path ? shots.get(pay.screenshot_path as string) ?? null : null,
      approvedAt: (r.approved_at as string | null) ?? null,
      createdAt: r.created_at as string,
      came: came.has(r.user_id as string),
    };
  });
  return {
    requests: rows.filter((r) => r.status === "requested"),
    awaitingPayment: rows.filter((r) => r.status === "approved_unpaid"),
    paymentToCheck: rows.filter((r) => r.status === "payment_submitted"),
    in: rows.filter((r) => r.status === "in"),
    closed: rows.filter((r) => r.status === "declined" || r.status === "released"),
  };
}
