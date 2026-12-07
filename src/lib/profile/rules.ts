import { normalizeInstagram, normalizeLinkedin } from "./social";

/** Profile limits. The database enforces the same ones (migrations 20261130000000, 20261206000100). */
export const NAME_MAX = 40;
/** The one-line pitch (stored as `hook`). Counted in code points, like Postgres. */
export const HOOK_MAX = 90;
export const WEEKENDS_MAX = 60;
export const BIO_MAX = 300;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** What the file pickers accept: the three above plus iPhone photos (HEIC/HEIF), re-encoded before upload. */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

/** HEIC/HEIF, the iPhone's default. Some browsers report no type, only the file name. */
export function isHeic(file: { type: string; name: string }): boolean {
  return /^image\/hei[cf](-sequence)?$/i.test(file.type) || (!file.type && /\.hei[cf]$/i.test(file.name));
}

/** A photo we can take: JPEG, PNG, WebP or HEIC/HEIF. */
export function isAcceptedPhoto(file: { type: string; name: string }): boolean {
  return (PHOTO_TYPES as readonly string[]).includes(file.type) || isHeic(file);
}
/** Longest side after re-encoding in the browser. */
export const PHOTO_MAX_SIDE = 1080;

/** Rotating placeholders for the pitch. */
export const PITCH_EXAMPLES = [
  "Will judge your chai, kindly",
  "Ex-architect, now bakes sourdough for strangers",
  "Knows every bookshop in Sector 29",
  "Runs at 6 am so you don't have to",
  "Can name the song in three notes",
];

export type ProfileFields = {
  name: string;
  hook: string;
  weekends: string | null;
  instagram: string | null;
  linkedin: string | null;
  bio: string | null;
  showInstagram: boolean;
};
export type ProfileErrors = Partial<Record<"name" | "hook" | "weekends" | "instagram" | "linkedin" | "bio" | "photo" | "form", string>>;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const length = (s: string) => [...s].length;

export function validateProfile(raw: {
  name: unknown;
  hook: unknown;
  weekends?: unknown;
  instagram?: unknown;
  linkedin?: unknown;
  bio?: unknown;
  showInstagram?: unknown;
}): { values: ProfileFields; errors: ProfileErrors } {
  const name = text(raw.name);
  const hook = text(raw.hook);
  const weekends = text(raw.weekends);
  const bio = text(raw.bio);
  const errors: ProfileErrors = {};
  if (!name) errors.name = "Add your first name.";
  else if (length(name) > NAME_MAX) errors.name = `Keep it to ${NAME_MAX} characters.`;
  if (!hook) errors.hook = "Add your one-line pitch.";
  else if (length(hook) > HOOK_MAX) errors.hook = `Keep it to ${HOOK_MAX} characters.`;
  if (length(weekends) > WEEKENDS_MAX) errors.weekends = `Keep it to ${WEEKENDS_MAX} characters.`;
  if (length(bio) > BIO_MAX) errors.bio = `Keep it to ${BIO_MAX} characters.`;
  const instagram = normalizeInstagram(text(raw.instagram));
  if (instagram === "invalid") errors.instagram = "Use your Instagram handle, like @maya.k.";
  const linkedin = normalizeLinkedin(text(raw.linkedin));
  if (linkedin === "invalid") errors.linkedin = "Use your LinkedIn profile link, like linkedin.com/in/maya-k.";
  return {
    values: {
      name,
      hook,
      weekends: weekends || null,
      instagram: instagram === "invalid" ? null : instagram,
      linkedin: linkedin === "invalid" ? null : linkedin,
      bio: bio || null,
      showInstagram: raw.showInstagram === "on" || raw.showInstagram === true,
    },
    errors,
  };
}

/** A photo path the person may save: a single file in their own folder. */
export function isOwnPhotoPath(userId: string, path: string): boolean {
  return new RegExp(`^${userId}/[A-Za-z0-9._-]+$`).test(path);
}
