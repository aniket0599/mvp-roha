import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { flushOutbox } from "@/lib/email/outbox";

/** Sends queued emails. For a scheduled job (sprint 04); needs the outbox secret. */
export async function POST(request: NextRequest) {
  const secret = process.env.OUTBOX_SECRET ?? "";
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const ok = secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return NextResponse.json({ ok: false }, { status: 401 });
  return NextResponse.json({ ok: true, ...(await flushOutbox(50)) });
}
