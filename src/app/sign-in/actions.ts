"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { googleEnabled } from "@/lib/supabase/auth-settings";
import { emailSignInEnabled } from "@/lib/flags";
import { safeNext } from "@/lib/routes";

export type LinkState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; field: "email" | "form"; message: string };

export type GoogleState = { status: "idle" } | { status: "error"; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function callbackUrl(next: string): string {
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}/auth/callback?next=${encodeURIComponent(next)}`;
}

/** Email sign-in link. Refused unless EMAIL_SIGNIN=on (local stack and CI only). */
export async function sendLink(_prev: LinkState, form: FormData): Promise<LinkState> {
  if (!emailSignInEnabled()) {
    return { status: "error", field: "form", message: "Sign in with Google." };
  }
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = safeNext(String(form.get("next") ?? ""));
  if (!EMAIL.test(email)) {
    return { status: "error", field: "email", message: "Enter an email address like name@example.com." };
  }

  const supabase = createSessionClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: callbackUrl(next), shouldCreateUser: true },
  });
  if (error) {
    const tooMany = error.status === 429;
    return {
      status: "error",
      field: "form",
      message: tooMany ? "Too many links sent. Wait a minute, then try again." : "The link didn't send. Try again.",
    };
  }
  return { status: "sent", email };
}

/** Google sign-in. Checks Google is on first, so nobody lands on a raw error page. */
export async function signInWithGoogle(_prev: GoogleState, form: FormData): Promise<GoogleState> {
  const next = safeNext(String(form.get("next") ?? ""));
  if (!(await googleEnabled())) {
    return { status: "error", message: "Google sign-in isn't available right now. Try again soon." };
  }
  const supabase = createSessionClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(next), queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) {
    return { status: "error", message: "Google sign-in didn't start. Try again." };
  }
  redirect(data.url);
}
