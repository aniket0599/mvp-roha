import { NextResponse, type NextRequest } from "next/server";
import { createSessionClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { supabaseAnalyticsRepo } from "@/lib/repos/analytics";
import { recordFromBody } from "@/lib/analytics/record";
import { MAX_BODY_BYTES } from "@/lib/analytics/events";

/**
 * Analytics sink. Signed in: written with the person's session (RLS: own user_id only).
 * Signed out: written server-side with a null user id. Returns no data.
 */
export async function POST(request: NextRequest) {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return NextResponse.json({ ok: false }, { status: 400 });
  const raw = await request.text().catch(() => "");

  const session = createSessionClient();
  const {
    data: { user },
  } = await session.auth.getUser();

  const result = user
    ? await recordFromBody(raw, { userId: user.id, repo: supabaseAnalyticsRepo(session) })
    : await recordFromBody(raw, { userId: null, repo: supabaseAnalyticsRepo(createAdminClient()) });

  return NextResponse.json({ ok: result.status === 202 }, { status: result.status });
}
