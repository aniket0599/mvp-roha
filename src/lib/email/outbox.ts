import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { waitUntil } from "@vercel/functions";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/site";
import { formatDay, formatTime } from "@/lib/events/time";
import { rupees } from "@/lib/events/upi";
import { DEFAULT_TEMPLATES, isUsable, renderEmail } from "./templates";

/**
 * The outbox worker (the architecture allows it the service role). Rows are queued by the
 * database when things happen; this claims them atomically (claim_outbox), sends them
 * through SMTP and records the result. Email addresses are read here and nowhere else.
 */

const MAX_ATTEMPTS = 5;

let transporter: Transporter | null = null;
function smtp(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
    });
  }
  return transporter;
}

type Row = { id: string; user_id: string; template: string; payload: { request_id?: string }; attempts: number };

async function firstName(db: SupabaseClient, userId: string): Promise<string> {
  const { data } = await db.from("profiles").select("name").eq("user_id", userId).maybeSingle();
  return (data?.name as string | null) ?? "there";
}

/** Everything a template may use. Unknown placeholders render empty. */
async function variables(db: SupabaseClient, row: Row): Promise<Record<string, string>> {
  const base = siteUrl();
  const vars: Record<string, string> = { first_name: await firstName(db, row.user_id), events_url: `${base}/events` };
  if (!row.payload.request_id) return vars;

  const { data: r } = await db
    .from("requests")
    .select("id, user_id, event_id, events(id, code, title, starts_at, hosted_by, what_to_expect, price_paise)")
    .eq("id", row.payload.request_id)
    .single();
  const e = (r?.events ?? null) as unknown as {
    id: string;
    code: string;
    title: string;
    starts_at: string | null;
    hosted_by: string | null;
    what_to_expect: string | null;
    price_paise: number;
  } | null;
  if (!r || !e) return vars;

  vars.event_title = e.title;
  vars.event_date = e.starts_at ? `${formatDay(e.starts_at)}, ${formatTime(e.starts_at)}` : "";
  vars.host_name = e.hosted_by ?? "Your host";
  vars.what_to_expect = e.what_to_expect ?? "";
  vars.event_url = `${base}/e/${e.code}`;
  vars.manage_url = `${base}/host/events/${e.id}`;
  vars.guest_name = await firstName(db, r.user_id as string);

  const { data: pay } = await db.from("payments").select("upi_reference, screenshot_path").eq("request_id", r.id).maybeSingle();
  if (e.price_paise > 0) {
    const proof = pay?.upi_reference
      ? ` They gave UPI reference ${pay.upi_reference}.`
      : pay?.screenshot_path
        ? " They added a payment screenshot."
        : "";
    // The guest's proof is a claim: the host checks her UPI app before approving.
    vars.payment_line = ` They say they paid ${rupees(e.price_paise)}.${proof} Check your UPI app before you approve.`;
    vars.refund_line = ` ${vars.host_name} has refunded you ${rupees(e.price_paise)}.`;
  }
  if (row.template === "you_are_in") {
    const { data: p } = await db.from("event_private").select("venue_name, address").eq("event_id", e.id).maybeSingle();
    vars.venue_name = (p?.venue_name as string | null) ?? "";
    vars.address = (p?.address as string | null) ?? "";
  }
  return vars;
}

async function template(db: SupabaseClient, key: string) {
  const { data } = await db.from("email_templates").select("subject, body").eq("key", key).maybeSingle();
  if (isUsable(data)) return data;
  if (data) console.error(`email template "${key}" is broken; using the built-in default`);
  return DEFAULT_TEMPLATES[key] ?? null;
}

async function sendOne(db: SupabaseClient, row: Row): Promise<void> {
  try {
    const t = await template(db, row.template);
    if (!t) throw new Error(`no template "${row.template}"`);
    const { data: user } = await db.auth.admin.getUserById(row.user_id);
    const to = user?.user?.email;
    if (!to) throw new Error("recipient has no email");
    const mail = renderEmail(t, await variables(db, row));
    await smtp().sendMail({ from: process.env.EMAIL_FROM ?? "huco <hello@huco.space>", to, ...mail });
    await db.from("notification_outbox").update({ status: "sent", sent_at: new Date().toISOString(), last_error: null }).eq("id", row.id);
  } catch (e) {
    const failed = row.attempts >= MAX_ATTEMPTS;
    await db
      .from("notification_outbox")
      .update({
        status: failed ? "failed" : "queued",
        last_error: e instanceof Error ? e.message.slice(0, 500) : "send failed",
        // Back off: 1, 2, 4, 8 minutes.
        send_after: new Date(Date.now() + 60_000 * 2 ** (row.attempts - 1)).toISOString(),
      })
      .eq("id", row.id);
  }
}

/** Sends what's queued. Safe to run in parallel: each row is claimed once. */
export async function flushOutbox(limit = 20): Promise<{ claimed: number }> {
  const db = createAdminClient();
  const { data, error } = await db.rpc("claim_outbox", { p_limit: limit });
  if (error || !data) return { claimed: 0 };
  const rows = data as Row[];
  await Promise.all(rows.map((row) => sendOne(db, row)));
  return { claimed: rows.length };
}

/**
 * Sends queued emails after the response, so the person never waits on SMTP. On Vercel the
 * function stays alive until it finishes (waitUntil); anything missed is retried by
 * /api/outbox/flush.
 */
export function sendQueuedEmailsSoon(): void {
  waitUntil(flushOutbox().catch(() => undefined));
}
