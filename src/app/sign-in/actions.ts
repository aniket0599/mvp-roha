"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/routes";

export type LinkState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; field: "email" | "form"; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function callbackUrl(next: string): string {
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}/auth/callback?next=${encodeURIComponent(next)}`;
}

export async function sendLink(_prev: LinkState, form: FormData): Promise<LinkState> {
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

export async function signInWithGoogle(form: FormData): Promise<void> {
  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = createSessionClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(next) },
  });
  if (error || !data.url) redirect(`/sign-in?error=google&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}
