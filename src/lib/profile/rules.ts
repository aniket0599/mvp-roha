/** Profile limits. The database enforces the same ones (migration 20261130000000). */
export const NAME_MAX = 40;
export const HOOK_MAX = 140;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** Longest side after re-encoding in the browser. */
export const PHOTO_MAX_SIDE = 1080;

export type ProfileFields = { name: string; hook: string };
export type ProfileErrors = Partial<Record<"name" | "hook" | "photo" | "form", string>>;

export function validateProfile(raw: { name: unknown; hook: unknown }): { values: ProfileFields; errors: ProfileErrors } {
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const hook = typeof raw.hook === "string" ? raw.hook.trim() : "";
  const errors: ProfileErrors = {};
  if (!name) errors.name = "Add your first name.";
  else if ([...name].length > NAME_MAX) errors.name = `Keep it to ${NAME_MAX} characters.`;
  if (!hook) errors.hook = "Add one interesting thing about you.";
  else if ([...hook].length > HOOK_MAX) errors.hook = `Keep it to ${HOOK_MAX} characters.`;
  return { values: { name, hook }, errors };
}

/** A photo path the person may save: a single file in their own folder. */
export function isOwnPhotoPath(userId: string, path: string): boolean {
  return new RegExp(`^${userId}/[A-Za-z0-9._-]+$`).test(path);
}
