"use server";

import { revalidatePath } from "next/cache";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { sendQueuedEmailsSoon } from "@/lib/email/outbox";

type Field = "reference" | "screenshot" | "answer" | "form";
export type SendResult = { ok: true; status: string } | { ok: false; field: Field; message: string };

const ERRORS: [RegExp, Field, string][] = [
  [/payments_unique_reference/, "reference", "That reference was already used for this event. Check it and try again."],
  [/12 digits/, "reference", "A UPI reference is 12 digits."],
  [/reference or a screenshot/, "reference", "Add the 12-digit UPI reference or a screenshot."],
  [/screenshot didn't upload/, "screenshot", "The screenshot didn't upload. Add it again."],
  [/all spots are taken/, "form", "All spots are taken."],
  [/has happened/, "form", "This event has happened."],
  [/isn't open/, "form", "This event isn't open."],
  [/finish your profile/, "form", "Finish your profile first."],
  [/hosts don't request/, "form", "You host this event."],
  [/requests_answer_check|char_length\(answer\)/, "answer", "Keep it to 300 characters."],
];

/** Sends a request (and, for a paid event, its payment) in one database call. */
export async function sendRequest(input: {
  eventId: string;
  answer: string;
  reference: string;
  screenshotPath: string | null;
}): Promise<SendResult> {
  const client = createSessionClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return { ok: false, field: "form", message: "Sign in again to send your request." };

  const reference = input.reference.replace(/\s/g, "") || null;
  const { data, error } = await client.rpc("request_to_join", {
    p_event: input.eventId,
    p_answer: input.answer.trim() || null,
    p_reference: reference,
    p_screenshot: input.screenshotPath,
  });

  if (error) {
    // A retry after a lost response: the request is already there, so it's sent.
    if (/requests_event_id_user_id_key|already requested/.test(error.message)) {
      revalidatePath("/e/[code]", "page");
      return { ok: true, status: "requested" };
    }
    for (const [pattern, field, message] of ERRORS) if (pattern.test(error.message)) return { ok: false, field, message };
    return { ok: false, field: "form", message: "That didn't send. Check your connection and try again." };
  }

  await trackServer(client, user.id, "request_sent", {
    event: input.eventId,
    has_reference: Boolean(reference),
    has_screenshot: Boolean(input.screenshotPath),
    auto: data === "in",
  });
  sendQueuedEmailsSoon();
  revalidatePath("/e/[code]", "page");
  return { ok: true, status: String(data) };
}
