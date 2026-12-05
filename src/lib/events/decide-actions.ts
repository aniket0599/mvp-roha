"use server";

import { revalidatePath } from "next/cache";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { sendQueuedEmailsSoon } from "@/lib/email/outbox";

export type HostAction = "approve" | "decline" | "confirm" | "release";
export type DecideResult = { ok: true } | { ok: false; message: string; stale?: boolean };

const FROM: Record<HostAction, string[]> = {
  approve: ["requested"],
  decline: ["requested"],
  confirm: ["payment_submitted"],
  release: ["approved_unpaid", "payment_submitted"],
};

const TRACK = {
  approve: "request_approved",
  decline: "request_declined",
  confirm: "payment_confirmed",
  release: "seat_released",
} as const;

/** What already happened, for a stale tab: "Maya's seat was already released." */
function already(status: string, name: string): string {
  switch (status) {
    case "approved_unpaid":
      return `${name} was already approved; they haven't paid yet.`;
    case "payment_submitted":
      return `${name} has already sent a payment to check.`;
    case "in":
      return `${name} is already in.`;
    case "declined":
      return `${name} was already declined.`;
    case "released":
      return `${name}'s seat was already released.`;
    default:
      return `${name}'s request has changed. Reload to see it.`;
  }
}

/**
 * The host's four moves. The database checks the writing host, the transition and the
 * capacity, moves the payment with the request, and queues the guest's email.
 */
export async function decideRequest(requestId: string, action: HostAction, name: string): Promise<DecideResult> {
  const client = createSessionClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { ok: false, message: "Sign in again." };

  const { data: before } = await client.from("requests").select("status, event_id, events(price_paise)").eq("id", requestId).maybeSingle();
  if (!before) return { ok: false, message: "This request isn't yours to decide." };
  const paid = ((before.events as unknown as { price_paise: number } | null)?.price_paise ?? 0) > 0;
  const target = action === "approve" ? (paid ? "approved_unpaid" : "in") : action === "decline" ? "declined" : action === "confirm" ? "in" : "released";

  // A double tap or a second tab that did the same thing: success, nothing changes.
  if (before.status === target) return { ok: true };
  if (!FROM[action].includes(before.status as string)) return { ok: false, stale: true, message: already(before.status as string, name) };

  const { data, error } = await client.from("requests").update({ status: target }).eq("id", requestId).select("id");
  if (error) {
    if (/full/.test(error.message)) return { ok: false, message: "The event is full." };
    const m = error.message.match(/already (\w+)/);
    if (m) return { ok: false, stale: true, message: already(m[1], name) };
    return { ok: false, message: "That didn't save. Check your connection and try again." };
  }
  if (!data || data.length === 0) return { ok: false, message: "This request isn't yours to decide." };

  await trackServer(client, user.id, TRACK[action], { event: before.event_id as string });
  sendQueuedEmailsSoon();
  revalidatePath(`/host/events/${before.event_id}`);
  return { ok: true };
}
