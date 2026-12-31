import { NextResponse, type NextRequest } from "next/server";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { loadHostEvent } from "@/lib/events/host";

const reply = (status: number) => NextResponse.json({ ok: status === 200 }, { status });

/**
 * The host marks that a guest came, or takes the mark back. The database decides who may
 * (the event's writing host), for whom (someone who is in) and when (once it has started).
 *
 * A route, not a server action: Next.js sends actions one at a time and drops the queue when
 * the page closes, and a host at the door taps through the whole list quickly.
 */
export async function POST(request: NextRequest) {
  // JSON only: another site can't send it with this person's cookies without asking first (CORS).
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply(415);
  const body = (await request.json().catch(() => null)) as { requestId?: unknown; came?: unknown } | null;
  if (typeof body?.requestId !== "string" || !/^[0-9a-f-]{36}$/.test(body.requestId) || typeof body.came !== "boolean") return reply(400);
  const { requestId, came } = body;

  const client = createSessionClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return reply(401);

  const { data: guest } = await client.from("requests").select("event_id, user_id").eq("id", requestId).maybeSingle();
  if (!guest) return reply(403);
  const key = { event_id: guest.event_id as string, user_id: guest.user_id as string };

  // Rows come back only when something changed, so a repeat is neither an error nor logged twice.
  const { data, error } = came
    ? await client.from("check_ins").upsert({ ...key, method: "host" }, { onConflict: "event_id,user_id", ignoreDuplicates: true }).select("user_id")
    : await client.from("check_ins").delete().match(key).select("user_id");
  if (error) return reply(error.code === "42501" ? 403 : 500);

  if ((data ?? []).length === 0) {
    // Nothing changed: fine if it was already so, a failure if the access rule refused quietly.
    const { data: row, error: readError } = await client.from("check_ins").select("user_id").match(key).maybeSingle();
    return reply(!readError && Boolean(row) === came ? 200 : 403);
  }
  await trackServer(client, user.id, came ? "guest_marked_came" : "guest_mark_removed", { event: key.event_id });
  return reply(200);
}

/** Which guests are marked, for the event's hosts. Anything but a full answer is an error, never an empty list. */
export async function GET(request: NextRequest) {
  const event = request.nextUrl.searchParams.get("event") ?? "";
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(event)) return reply(400);

  const client = createSessionClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return reply(401);

  const [host, guests, marks] = await Promise.all([
    loadHostEvent(client, user.id, event), // the same rule as the manage page
    client.from("requests").select("id, user_id").eq("event_id", event).eq("status", "in"),
    client.from("check_ins").select("user_id").eq("event_id", event),
  ]);
  if (!host) return reply(403);
  if (guests.error || marks.error) return reply(500);

  const marked = new Set(marks.data.map((m) => m.user_id as string));
  const came = guests.data.filter((g) => marked.has(g.user_id as string)).map((g) => g.id as string);
  return NextResponse.json({ ok: true, came }, { headers: { "Cache-Control": "no-store" } });
}
