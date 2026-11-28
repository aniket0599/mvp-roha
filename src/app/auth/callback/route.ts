import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { safeNext } from "@/lib/routes";

const EMAIL_TYPES: EmailOtpType[] = ["email", "magiclink", "signup"];

/**
 * Lands from the email link (token_hash: works on any device) or from Google
 * (code: same browser), and starts the session.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");

  const fail = () => {
    const target = new URL("/sign-in", url.origin);
    target.searchParams.set("error", "link");
    target.searchParams.set("next", next);
    return NextResponse.redirect(target);
  };

  const supabase = createSessionClient();
  let result;
  if (tokenHash && type && EMAIL_TYPES.includes(type)) {
    result = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  } else if (code) {
    result = await supabase.auth.exchangeCodeForSession(code);
  } else {
    return fail();
  }
  const user = result.data.user;
  if (result.error || !user) return fail();

  await trackServer(supabase, user.id, "signed_in", { method: user.app_metadata.provider ?? "email" });
  return NextResponse.redirect(new URL(next, url.origin));
}
