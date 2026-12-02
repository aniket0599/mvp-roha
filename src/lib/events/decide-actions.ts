"use server";

import { revalidatePath } from "next/cache";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { sendQueuedEmailsSoon } from "@/lib/email/outbox";

export type DecideResult = { ok: true } | { ok: false; message: string; stale?: boolean };

/**
 * Approve (in) or decline a waiting request. The database checks the host, the event's
 * capacity and the transition, and moves the payment with the request.
 */
export async function decideRequest(requestId: string, decision: "in" | "declined"): Promise<DecideResult> {
  const client = createSessionClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { ok: false, message: "Sign in again." };

  const { data: before } = await client.from("requests").select("status, event_id").eq("id", requestId).maybeSingle();
  if (!before) return { ok: false, message: "This request isn't yours to decide." };
  // A double tap or a second tab: the same decision already made is a success, not an error.
  if (before.status === decision) return { ok: true };
  // Decided elsewhere (another tab): say which way, so a host who just refunded knows the
  // guest is in after all (QA round 1, B3).
  if (before.status === "in") return { ok: false, stale: true, message: "Already approved in another tab: they're in. If you refunded them, ask them to send the money again." };
  if (before.status === "declined") return { ok: false, stale: true, message: "Already declined in another tab." };
  if (before.status !== "requested") return { ok: false, stale: true, message: "This request was already decided." };

  const { data, error } = await client.from("requests").update({ status: decision }).eq("id", requestId).select("id");
  if (error) {
    if (/full/.test(error.message)) return { ok: false, message: "The event is full." };
    if (/already decided/.test(error.message)) return { ok: false, stale: true, message: "This request was already decided in another tab. Reload to see it." };
    return { ok: false, message: "That didn't save. Check your connection and try again." };
  }
  if (!data || data.length === 0) return { ok: false, message: "This request isn't yours to decide." };

  await trackServer(client, user.id, decision === "in" ? "request_approved" : "request_declined", { event: before.event_id as string });
  sendQueuedEmailsSoon();
  revalidatePath(`/host/events/${before.event_id}`);
  return { ok: true };
}
