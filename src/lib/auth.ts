import "server-only";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { supabaseProfilesRepo, type ProfileSummary } from "@/lib/repos/profiles";
import { HOST_APPLY } from "@/lib/routes";

/** Server-side host check, behind the middleware guard. */
export async function requireHost(): Promise<ProfileSummary> {
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/host");

  const profile = await supabaseProfilesRepo(supabase).get(user.id);
  if (!profile?.isHost) redirect(HOST_APPLY);
  return profile;
}
