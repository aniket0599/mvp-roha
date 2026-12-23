"use server";

import { revalidatePath } from "next/cache";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { sendQueuedEmailsSoon } from "@/lib/email/outbox";
import { normalizeInstagram, normalizeLinkedin } from "@/lib/profile/social";

type RequestField = "answer" | "instagram" | "linkedin" | "form";
export type SendResult = { ok: true; status: string } | { ok: false; field: RequestField; message: string };

const REQUEST_ERRORS: [RegExp, RequestField, string][] = [
  [/add your Instagram or LinkedIn/, "instagram", "Add your Instagram or LinkedIn. Only the host sees it."],
  [/all spots are taken/, "form", "All spots are taken."],
  [/has happened/, "form", "This event has happened."],
  [/isn't open/, "form", "This event isn't open."],
  [/finish your profile/, "form", "Finish your profile first."],
  [/add your birthday/, "form", "Add your birthday and what you're into first, on You."],
  [/hosts don't request/, "form", "You host this event."],
  [/requests_answer_check|char_length\(answer\)/, "answer", "Keep it to 300 characters."],
];

/**
 * Step 1: request to join, answering the host's question. A paid request needs an Instagram
 * or LinkedIn link; if the guest adds one here it's saved to their (private) profile first.
 */
export async function sendRequest(input: {
  eventId: string;
  answer: string;
  instagram?: string;
  linkedin?: string;
}): Promise<SendResult> {
  const client = createSessionClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { ok: false, field: "form", message: "Sign in again to send your request." };

  if (input.instagram !== undefined || input.linkedin !== undefined) {
    const instagram = normalizeInstagram(input.instagram ?? "");
    const linkedin = normalizeLinkedin(input.linkedin ?? "");
    if (instagram === "invalid") return { ok: false, field: "instagram", message: "Use your Instagram handle, like @maya.k." };
    if (linkedin === "invalid") return { ok: false, field: "linkedin", message: "Use your LinkedIn profile link, like linkedin.com/in/maya-k." };
    if (instagram || linkedin) {
      const { error } = await client
        .from("member_contacts")
        .upsert({ user_id: user.id, instagram, linkedin }, { onConflict: "user_id" });
      if (error) return { ok: false, field: "form", message: "Your link didn't save. Try again." };
      await trackServer(client, user.id, "socials_saved", { instagram: Boolean(instagram), linkedin: Boolean(linkedin) });
    }
  }

  const { data, error } = await client.rpc("request_to_join", { p_event: input.eventId, p_answer: input.answer.trim() || null });
  if (error) {
    // A retry after a lost response (or a double tap): the request is already there.
    if (/requests_event_id_user_id_key|already requested/.test(error.message)) {
      revalidatePath("/e/[code]", "page");
      return { ok: true, status: "requested" };
    }
    for (const [pattern, field, message] of REQUEST_ERRORS) if (pattern.test(error.message)) return { ok: false, field, message };
    return { ok: false, field: "form", message: "That didn't send. Check your connection and try again." };
  }

  await trackServer(client, user.id, "request_sent", { event: input.eventId, auto: data === "in" });
  sendQueuedEmailsSoon();
  revalidatePath("/e/[code]", "page");
  return { ok: true, status: String(data) };
}

type ProofField = "reference" | "screenshot" | "form";
export type ProofResult = { ok: true } | { ok: false; field: ProofField; message: string };

const PROOF_ERRORS: [RegExp, ProofField, string][] = [
  [/payments_unique_reference/, "reference", "That reference was already used for this event. Check it and try again."],
  [/12 digits/, "reference", "A UPI reference is 12 digits."],
  [/reference or a screenshot/, "reference", "Add the 12-digit UPI reference or a screenshot."],
  [/screenshot didn't upload/, "screenshot", "The screenshot didn't upload. Add it again."],
  [/already released/, "form", "Your seat was released, so this payment wasn't sent."],
  [/already in/, "form", "You're already in."],
  [/already declined/, "form", "This request was declined."],
  [/already requested/, "form", "The host hasn't approved you yet."],
];

/** Step 2 (paid events, after approval): proof of payment. Sending again corrects it. */
export async function submitPayment(input: { requestId: string; reference: string; screenshotPath: string | null }): Promise<ProofResult> {
  const client = createSessionClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { ok: false, field: "form", message: "Sign in again to send your payment." };

  const reference = input.reference.replace(/\s/g, "") || null;
  const { error } = await client.rpc("submit_payment", {
    p_request: input.requestId,
    p_reference: reference,
    p_screenshot: input.screenshotPath,
  });
  if (error) {
    for (const [pattern, field, message] of PROOF_ERRORS) if (pattern.test(error.message)) return { ok: false, field, message };
    return { ok: false, field: "form", message: "That didn't send. Check your connection and try again." };
  }
  await trackServer(client, user.id, "payment_submitted", {
    request: input.requestId,
    has_reference: Boolean(reference),
    has_screenshot: Boolean(input.screenshotPath),
  });
  sendQueuedEmailsSoon();
  revalidatePath("/e/[code]", "page");
  return { ok: true };
}
