import { birthdayProblem } from "./age";
import { normalizeInstagram, normalizeLinkedin } from "./social";

/** Profile limits. The database enforces the same ones (migrations 20261130000000, 20261206000100, 20261224000000). */
export const NAME_MAX = 40;
/** The one-line pitch (stored as `hook`). Counted in code points, like Postgres. */
export const HOOK_MAX = 90;
export const WEEKENDS_MAX = 60;
export const BIO_MAX = 300;
export const PROFESSION_MAX = 60;
export const ANSWER_MAX = 120;
export const INTERESTS_MAX = 8;
/** Interests that count towards a finished card. */
export const INTERESTS_FOR_CARD = 3;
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
  promptId: string | null;
  answer: string | null;
};
/** "About you": also asked on its own, of members from before sprint 07. */
export type DetailsFields = { birthDate: string; profession: string | null; interests: string[] };
export type ProfileField =
  | "photo" | "name" | "hook"
  | "birthday" | "profession" | "interests"
  | "answer" | "bio" | "weekends" | "instagram" | "linkedin";
export type ProfileErrors = Partial<Record<ProfileField | "form", string>>;

/** First run's three steps, in field order. A server error opens the step that holds it. */
export const STEP_FIELDS: readonly (readonly ProfileField[])[] = [
  ["photo", "name", "hook"],
  ["birthday", "profession", "interests"],
  ["answer", "bio", "weekends", "instagram", "linkedin"],
];

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const length = (s: string) => [...s].length;

/** Cuts by code points, like the database (HTML maxLength counts an emoji as two). */
export const clip = (v: string, max: number) => (length(v) > max ? [...v].slice(0, max).join("") : v);

export function validateDetails(raw: { birthDate: unknown; profession: unknown; interests: unknown }): {
  values: DetailsFields;
  errors: ProfileErrors;
} {
  const birthDate = text(raw.birthDate);
  const profession = text(raw.profession);
  const interests = Array.isArray(raw.interests) ? [...new Set(raw.interests.filter((i): i is string => typeof i === "string"))] : [];
  const errors: ProfileErrors = {};
  const birthday = birthdayProblem(birthDate);
  if (birthday) errors.birthday = birthday;
  if (length(profession) > PROFESSION_MAX) errors.profession = `Keep it to ${PROFESSION_MAX} characters.`;
  if (interests.length === 0) errors.interests = "Pick at least one.";
  else if (interests.length > INTERESTS_MAX) errors.interests = `Pick up to ${INTERESTS_MAX}.`;
  return { values: { birthDate, profession: profession || null, interests }, errors };
}

export function validateProfile(raw: {
  name: unknown;
  hook: unknown;
  weekends?: unknown;
  instagram?: unknown;
  linkedin?: unknown;
  bio?: unknown;
  showInstagram?: unknown;
  promptId?: unknown;
  answer?: unknown;
}): { values: ProfileFields; errors: ProfileErrors } {
  const name = text(raw.name);
  const hook = text(raw.hook);
  const weekends = text(raw.weekends);
  const bio = text(raw.bio);
  const answer = text(raw.answer);
  const promptId = text(raw.promptId);
  const errors: ProfileErrors = {};
  if (!name) errors.name = "Add your first name.";
  else if (length(name) > NAME_MAX) errors.name = `Keep it to ${NAME_MAX} characters.`;
  if (!hook) errors.hook = "Add your one-line pitch.";
  else if (length(hook) > HOOK_MAX) errors.hook = `Keep it to ${HOOK_MAX} characters.`;
  if (length(weekends) > WEEKENDS_MAX) errors.weekends = `Keep it to ${WEEKENDS_MAX} characters.`;
  if (length(bio) > BIO_MAX) errors.bio = `Keep it to ${BIO_MAX} characters.`;
  if (length(answer) > ANSWER_MAX) errors.answer = `Keep it to ${ANSWER_MAX} characters.`;
  else if (answer && !promptId) errors.answer = "Pick a prompt for your answer.";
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
      showInstagram: raw.showInstagram === true,
      promptId: promptId && answer ? promptId : null,
      answer: promptId && answer ? answer : null,
    },
    errors,
  };
}

/** A photo path the person may save: a single file in their own folder. */
export function isOwnPhotoPath(userId: string, path: string): boolean {
  return new RegExp(`^${userId}/[A-Za-z0-9._-]+$`).test(path);
}
