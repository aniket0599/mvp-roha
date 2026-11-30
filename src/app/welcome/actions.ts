"use server";

import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { safeNext } from "@/lib/routes";

/** "I'm 18 or older": sets adult_confirmed_at once; repeats change nothing. */
export async function confirmAdult(form: FormData): Promise<void> {
  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  const { data } = await supabase
    .from("profiles")
    .update({ adult_confirmed_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("adult_confirmed_at", null)
    .select("user_id");
  if (data && data.length > 0) await trackServer(supabase, user.id, "adult_confirmed");
  redirect(`/welcome?next=${encodeURIComponent(next)}`);
}

/** "I'm not": signs out and says why. */
export async function declineAdult(form: FormData): Promise<void> {
  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    await trackServer(supabase, user.id, "adult_declined");
    await supabase.auth.signOut();
  }
  redirect(`/sign-in?error=adult&next=${encodeURIComponent(next)}`);
}
