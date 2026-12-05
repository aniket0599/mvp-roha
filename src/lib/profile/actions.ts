"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { sendQueuedEmailsSoon } from "@/lib/email/outbox";
import { safeNext } from "@/lib/routes";
import { AVATARS } from "./server";
import { isOwnPhotoPath, validateProfile, type ProfileErrors } from "./rules";

export type SaveState = { status: "idle" } | { status: "error"; errors: ProfileErrors };

/**
 * Saves name, the one-line pitch, the weekends line, private social links (and, for hosts,
 * the bio and whether their Instagram shows) and the photo path. The photo itself was already
 * uploaded from the browser into avatars/<user id>/; here we check it is there and
 * remove any other files in the folder so exactly one photo is kept.
 */
export async function saveProfile(_prev: SaveState, form: FormData): Promise<SaveState> {
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  const mode = form.get("mode") === "edit" ? "edit" : "welcome";
  const { values, errors } = validateProfile({
    name: form.get("name"),
    hook: form.get("hook"),
    weekends: form.get("weekends"),
    instagram: form.get("instagram"),
    linkedin: form.get("linkedin"),
    bio: form.get("bio"),
    showInstagram: form.get("show_instagram"),
  });
  const photoPath = String(form.get("photo_path") ?? "") || null;
  if (photoPath && !isOwnPhotoPath(user.id, photoPath)) errors.photo = "That photo didn't upload. Try again.";

  const { data: folder } = await supabase.storage.from(AVATARS).list(user.id, { limit: 100 });
  const files = (folder ?? []).map((f) => `${user.id}/${f.name}`);
  if (photoPath && !files.includes(photoPath)) errors.photo = "That photo didn't upload. Try again.";
  if (Object.keys(errors).length > 0) return { status: "error", errors };

  const { data: before } = await supabase
    .from("profiles")
    .select("name, hook, photo_path, is_host")
    .eq("user_id", user.id)
    .maybeSingle();
  const { data: oldLinks } = await supabase.from("member_contacts").select("instagram, linkedin").eq("user_id", user.id).maybeSingle();

  // Hosts also have a bio and choose whether their Instagram shows on their host profile.
  const hostFields = before?.is_host ? { bio: values.bio, show_instagram: values.showInstagram } : {};
  const { error } = await supabase
    .from("profiles")
    .update({ name: values.name, hook: values.hook, weekends: values.weekends, photo_path: photoPath, ...hostFields })
    .eq("user_id", user.id);
  if (error) return { status: "error", errors: { form: "That didn't save. Check your details and try again." } };

  // Social links are private (member_contacts): saved only when they change.
  const linksChanged = (oldLinks?.instagram ?? null) !== values.instagram || (oldLinks?.linkedin ?? null) !== values.linkedin;
  if (linksChanged) {
    const { error: linkError } = await supabase
      .from("member_contacts")
      .upsert({ user_id: user.id, instagram: values.instagram, linkedin: values.linkedin }, { onConflict: "user_id" });
    if (linkError) return { status: "error", errors: { form: "Your links didn't save. Check them and try again." } };
    await trackServer(supabase, user.id, "socials_saved", { instagram: Boolean(values.instagram), linkedin: Boolean(values.linkedin) });
  }

  const stale = files.filter((f) => f !== photoPath);
  if (stale.length > 0) await supabase.storage.from(AVATARS).remove(stale);

  const firstTime = !before?.name || !before?.hook;
  await trackServer(supabase, user.id, firstTime ? "profile_completed" : "profile_updated");
  if (photoPath && photoPath !== before?.photo_path) await trackServer(supabase, user.id, "photo_uploaded");

  // The database queued the welcome email when the profile became complete.
  if (firstTime) sendQueuedEmailsSoon();
  revalidatePath("/you");
  redirect(mode === "edit" ? "/you" : safeNext(String(form.get("next") ?? "")));
}
