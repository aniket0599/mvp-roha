import type { NextRequest } from "next/server";
import { redirectNoStore } from "@/lib/no-store";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { emailSignInEnabled } from "@/lib/flags";
import { safeNext } from "@/lib/routes";

const EMAIL_TYPES: EmailOtpType[] = ["email", "magiclink", "signup"];

/**
 * Lands from Google (code exchange) or, where EMAIL_SIGNIN=on, from an email link
 * (token_hash, works on any device), and starts the session.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));

  const backToSignIn = (reason: "link" | "google") => {
    const target = new URL("/sign-in", url.origin);
    target.searchParams.set("error", reason);
    target.searchParams.set("next", next);
    return redirectNoStore(target);
  };

  // Google returns ?error=access_denied when someone cancels.
  if (url.searchParams.get("error")) return backToSignIn("google");

  const supabase = createSessionClient();
  const tokenHash = url.searchParams.get("token_hash");
  const code = url.searchParams.get("code");

  if (tokenHash) {
    const type = url.searchParams.get("type") as EmailOtpType | null;
    if (!emailSignInEnabled() || !type || !EMAIL_TYPES.includes(type)) return backToSignIn("link");
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error || !data.user) return backToSignIn("link");
    await trackServer(supabase, data.user.id, "signed_in", { method: "email" });
    return redirectNoStore(new URL(next, url.origin));
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) return backToSignIn("google");
    await trackServer(supabase, data.user.id, "signed_in", { method: data.user.app_metadata.provider ?? "google" });
    return redirectNoStore(new URL(next, url.origin));
  }

  return backToSignIn("link");
}
