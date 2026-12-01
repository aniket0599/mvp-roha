"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { EVENT_PHOTOS } from "./load";
import { hostCommunityIds } from "./host";
import { validateEvent, type EventErrors, type EventInput } from "./validate";

export type SaveResult =
  | { ok: true; id: string; code: string; status: "draft" | "published" }
  | { ok: false; errors: EventErrors };

const ERROR_MAP: [RegExp, keyof EventErrors, string][] = [
  [/must be in the future/, "when", "Pick a time in the future."],
  [/price is locked/, "price", "The price is locked once people have requested."],
  [/only the event's creator changes its price/, "price", "Only the host who made this event can change the price."],
  [/UPI ID is locked/, "upiId", "The UPI ID is locked once people have requested."],
  [/only the event's creator sets its UPI ID/, "upiId", "Only the host who made this event can change the UPI ID."],
  [/capacity can't be below/, "capacity", "Capacity can't be below the number of people who are in."],
  [/venue name and address are required/, "address", "Add the venue name and address."],
  [/UPI ID is required/, "upiId", "Add the UPI ID guests pay."],
  [/date, area, hosted by and capacity/, "form", "Fill in the date, area, host and capacity."],
  [/events_title_check/, "title", "Keep the title to 60 characters."],
  [/events_area_check/, "area", "Keep the area to 40 characters."],
  [/events_price_paise_check/, "price", "Use whole rupees, up to ₹10,000."],
  [/events_capacity_check/, "capacity", "Between 2 and 200 people."],
  [/event_payment_details_upi_id_check/, "upiId", "Use your UPI ID, like name@okaxis."],
  [/event_private_venue_name_check/, "venueName", "Keep the venue name to 80 characters."],
  [/event_private_address_check/, "address", "Keep the address to 300 characters."],
];

function mapDbError(message: string | undefined): EventErrors {
  for (const [pattern, field, text] of ERROR_MAP) if (message && pattern.test(message)) return { [field]: text };
  return { form: "That didn't save. Check your connection and try again." };
}

/** A host's first event creates their community behind the scenes. */
async function ensureCommunity(client: SupabaseClient, userId: string, name: string): Promise<string | null> {
  const existing = await hostCommunityIds(client, userId);
  if (existing.length > 0) return existing[0];
  const slug = `host-${crypto.randomUUID().slice(0, 8)}`;
  const { data, error } = await client
    .from("communities")
    .insert({ slug, name: `${name}'s events`, owner_id: userId })
    .select("id")
    .single();
  if (error || !data) return null;
  const { error: memberError } = await client.from("community_members").insert({ community_id: data.id, user_id: userId, role: "host" });
  return memberError ? null : (data.id as string);
}

/** Removes files in the event's folder that the event no longer uses. */
async function cleanUpPhotos(client: SupabaseClient, eventId: string, keep: (string | null)[]) {
  const { data } = await client.storage.from(EVENT_PHOTOS).list(eventId, { limit: 100 });
  const stale = (data ?? []).map((f) => `${eventId}/${f.name}`).filter((p) => !keep.includes(p));
  if (stale.length) await client.storage.from(EVENT_PHOTOS).remove(stale);
}

/**
 * Saves the host's event. A draft needs only a title. Publishing saves everything first,
 * then flips the status, so a half-saved event is never published (the database also
 * refuses to publish without the venue, address and, for paid events, the UPI ID).
 */
export async function saveEvent(input: EventInput, intent: "draft" | "publish"): Promise<SaveResult> {
  const client = createSessionClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { ok: false, errors: { form: "Sign in again to save." } };
  const { data: me } = await client.from("profiles").select("name, is_host").eq("user_id", user.id).maybeSingle();
  if (!me?.is_host) return { ok: false, errors: { form: "Only hosts can create events." } };

  const { clean, errors } = validateEvent(input, intent);
  const ownFolder = (p: string) => input.id !== null && p.startsWith(`${input.id}/`);
  if (input.coverPath && !ownFolder(input.coverPath)) errors.photos = "That photo didn't upload. Try again.";
  if (input.photoPaths.some((p) => !ownFolder(p))) errors.photos = "That photo didn't upload. Try again.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const fields = {
    title: clean.title,
    starts_at: clean.startsAt,
    area: clean.area,
    hosted_by: clean.hostedBy,
    description: clean.description,
    what_to_expect: clean.whatToExpect,
    who_for: clean.whoFor,
    price_paise: clean.pricePaise,
    capacity: clean.capacity,
    approval: clean.approval,
    custom_question: clean.customQuestion,
    poster_color: clean.posterColor,
    cover_path: input.coverPath,
    photo_paths: input.photoPaths,
  };

  let id = input.id;
  let before: { status: string; price_paise: number } | null = null;
  if (!id) {
    const community = await ensureCommunity(client, user.id, me.name ?? "Host");
    if (!community) return { ok: false, errors: { form: "That didn't save. Try again." } };
    // The id is made here: reading the new row back in the same statement would be
    // checked against a policy that can't see the row yet.
    id = crypto.randomUUID();
    const { error } = await client
      .from("events")
      .insert({ ...fields, id, community_id: community, created_by: user.id, status: "draft" });
    if (error) return { ok: false, errors: mapDbError(error.message) };
  } else {
    const { data: current } = await client.from("events").select("status, price_paise").eq("id", id).maybeSingle();
    if (!current) return { ok: false, errors: { form: "This event isn't yours to edit." } };
    before = current;
    // Leave the price out when unchanged, so a locked price never blocks other edits.
    const update: Record<string, unknown> = { ...fields };
    if (current.price_paise === clean.pricePaise) delete update.price_paise;
    const { error } = await client.from("events").update(update).eq("id", id);
    if (error) return { ok: false, errors: mapDbError(error.message) };
  }

  const { error: privateError } = await client
    .from("event_private")
    .upsert({ event_id: id, venue_name: clean.venueName, address: clean.address });
  if (privateError) return { ok: false, errors: mapDbError(privateError.message) };

  if (clean.upiId) {
    const { data: pay } = await client.from("event_payment_details").select("upi_id").eq("event_id", id).maybeSingle();
    if (pay?.upi_id !== clean.upiId) {
      const { error } = await client.from("event_payment_details").upsert({ event_id: id, upi_id: clean.upiId });
      if (error) return { ok: false, errors: mapDbError(error.message) };
    }
  }

  await cleanUpPhotos(client, id, [input.coverPath, ...input.photoPaths]);

  let status: "draft" | "published" = before?.status === "published" ? "published" : "draft";
  if (intent === "publish" && status !== "published") {
    const { error } = await client.from("events").update({ status: "published" }).eq("id", id);
    if (error) return { ok: false, errors: mapDbError(error.message) };
    status = "published";
    await trackServer(client, user.id, "event_published", { event: id });
  } else if (status === "published") {
    await trackServer(client, user.id, "event_updated", { event: id });
  } else {
    await trackServer(client, user.id, "event_draft_saved", { event: id });
  }

  const { data: saved } = await client.from("events").select("code").eq("id", id).single();
  revalidatePath("/host");
  return { ok: true, id, code: saved?.code as string, status };
}
