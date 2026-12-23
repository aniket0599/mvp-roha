"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { sendQueuedEmailsSoon } from "@/lib/email/outbox";
import { AVATARS } from "./server";
import { isOwnPhotoPath, validateDetails, validateProfile, type ProfileErrors } from "./rules";

export type SaveResult = { status: "ok" } | { status: "signed-out" } | { status: "error"; errors: ProfileErrors };

export interface DetailsInput {
  birthDate: string;
  profession: string;
  interests: string[];
}

export interface ProfileInput extends DetailsInput {
  name: string;
  hook: string;
  weekends: string;
  bio: string;
  instagram: string;
  linkedin: string;
  showInstagram: boolean;
  promptId: string;
  answer: string;
  photoPath: string;
}

const FAILED = "That didn't save. Check your connection and try again.";

/** Database refusals the form's own checks can miss (a stale tab, a clock at midnight). */
const SAVE_ERRORS: [RegExp, ProfileErrors][] = [
  [/18 and over/, { birthday: "huco is for people 18 and over. We'd love to see you then." }],
  [/birthday/, { birthday: "Check your birthday." }],
  [/interest/, { interests: "Pick from the list, up to 8." }],
  [/prompt_answers/, { answer: "That prompt has changed. Pick one again." }],
];

function refused(message: string): SaveResult {
  for (const [pattern, errors] of SAVE_ERRORS) if (pattern.test(message)) return { status: "error", errors };
  return { status: "error", errors: { form: FAILED } };
}

async function me(client: SupabaseClient): Promise<string | null> {
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

/**
 * Saves the whole profile in one database transaction (public.save_profile), so a save is all
 * or nothing. The photo was already uploaded from the browser into avatars/<user id>/; here we
 * check it is there and, after saving, remove any other file so exactly one is kept.
 */
export async function saveProfile(input: ProfileInput): Promise<SaveResult> {
  const supabase = createSessionClient();
  const userId = await me(supabase);
  if (!userId) return { status: "signed-out" };

  const { values, errors: profileErrors } = validateProfile(input);
  const { values: details, errors: detailErrors } = validateDetails(input);
  const errors = { ...profileErrors, ...detailErrors };
  const photoPath = input.photoPath || null;
  const { data: folder } = await supabase.storage.from(AVATARS).list(userId, { limit: 100 });
  const files = (folder ?? []).map((f) => `${userId}/${f.name}`);
  if (photoPath && (!isOwnPhotoPath(userId, photoPath) || !files.includes(photoPath))) {
    errors.photo = "That photo didn't upload. Try again.";
  }
  if (Object.keys(errors).length > 0) return { status: "error", errors };

  const [{ data: before }, { data: oldLinks }] = await Promise.all([
    supabase.from("profiles").select("name, hook, photo_path").eq("user_id", userId).maybeSingle(),
    supabase.from("member_contacts").select("instagram, linkedin").eq("user_id", userId).maybeSingle(),
  ]);

  const { error } = await supabase.rpc("save_profile", {
    p_name: values.name,
    p_hook: values.hook,
    p_weekends: values.weekends,
    p_bio: values.bio,
    p_profession: details.profession,
    p_photo_path: photoPath,
    p_show_instagram: values.showInstagram,
    p_instagram: values.instagram,
    p_linkedin: values.linkedin,
    p_birth_date: details.birthDate,
    p_interests: details.interests,
    p_prompt: values.promptId,
    p_answer: values.answer,
  });
  if (error) return refused(error.message);

  const stale = files.filter((f) => f !== photoPath);
  if (stale.length > 0) await supabase.storage.from(AVATARS).remove(stale);

  // profile_completed and interest_selected are logged by the database, inside the save.
  const firstTime = !before?.name || !before?.hook;
  if (!firstTime) await trackServer(supabase, userId, "profile_updated");
  if (photoPath && photoPath !== before?.photo_path) await trackServer(supabase, userId, "photo_uploaded");
  if ((oldLinks?.instagram ?? null) !== values.instagram || (oldLinks?.linkedin ?? null) !== values.linkedin) {
    await trackServer(supabase, userId, "socials_saved", { instagram: Boolean(values.instagram), linkedin: Boolean(values.linkedin) });
  }
  // The database queued the welcome email when the profile became complete.
  if (firstTime) sendQueuedEmailsSoon();
  revalidatePath("/", "layout");
  return { status: "ok" };
}

/** "About you" on its own, for members from before sprint 07. */
export async function saveDetails(input: DetailsInput): Promise<SaveResult> {
  const supabase = createSessionClient();
  if (!(await me(supabase))) return { status: "signed-out" };
  const { values, errors } = validateDetails(input);
  if (Object.keys(errors).length > 0) return { status: "error", errors };
  const { error } = await supabase.rpc("save_details", {
    p_birth_date: values.birthDate,
    p_profession: values.profession,
    p_interests: values.interests,
  });
  if (error) return refused(error.message);
  revalidatePath("/", "layout");
  return { status: "ok" };
}

/** Writes the member's own private row (created on first use). */
async function savePrivate(fields: { discoverable: boolean } | { details_skipped_at: string }): Promise<SaveResult> {
  const supabase = createSessionClient();
  const userId = await me(supabase);
  if (!userId) return { status: "signed-out" };
  const { error } = await supabase.from("member_private").upsert({ user_id: userId, ...fields }, { onConflict: "user_id" });
  if (error) return refused(error.message);
  revalidatePath("/", "layout");
  return { status: "ok" };
}

/** "Later": works once per person, on every device. */
export async function skipDetails(): Promise<SaveResult> {
  return savePrivate({ details_skipped_at: new Date().toISOString() });
}

export async function setDiscoverable(on: boolean): Promise<SaveResult> {
  return savePrivate({ discoverable: on === true });
}
