import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ageOn, indiaToday } from "./age";
import type { ProfileInput } from "./actions";
import { INTERESTS_FOR_CARD, type ProfileField } from "./rules";

export const AVATARS = "avatars";
/** Signed photo URLs, made with the viewer's own session, last at most an hour. */
export const PHOTO_URL_SECONDS = 3600;

export interface MyProfile {
  userId: string;
  name: string | null;
  /** The one-line pitch. */
  hook: string | null;
  weekends: string | null;
  profession: string | null;
  bio: string | null;
  showInstagram: boolean;
  isHost: boolean;
  /** Private: only the member, huco and hosts of events they request see these. */
  instagram: string | null;
  linkedin: string | null;
  photoPath: string | null;
  photoUrl: string | null;
  adultConfirmed: boolean;
}

export async function signedPhotoUrl(client: SupabaseClient, path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await client.storage.from(AVATARS).createSignedUrl(path, PHOTO_URL_SECONDS);
  return data?.signedUrl ?? null;
}

export async function getMyProfile(client: SupabaseClient, userId: string): Promise<MyProfile | null> {
  const [{ data }, { data: links }] = await Promise.all([
    client
      .from("profiles")
      .select("user_id, name, hook, weekends, profession, bio, show_instagram, is_host, photo_path, adult_confirmed_at")
      .eq("user_id", userId)
      .maybeSingle(),
    client.from("member_contacts").select("instagram, linkedin").eq("user_id", userId).maybeSingle(),
  ]);
  if (!data) return null;
  return {
    userId: data.user_id,
    name: data.name,
    hook: data.hook,
    weekends: data.weekends,
    profession: data.profession,
    bio: data.bio,
    showInstagram: data.show_instagram === true,
    isHost: data.is_host === true,
    instagram: (links?.instagram as string | null) ?? null,
    linkedin: (links?.linkedin as string | null) ?? null,
    photoPath: data.photo_path,
    photoUrl: await signedPhotoUrl(client, data.photo_path),
    adultConfirmed: Boolean(data.adult_confirmed_at),
  };
}

export interface Stamp {
  communityId: string;
  communityName: string;
  showUps: number;
  streak: number;
  isRegular: boolean;
}

/** Standing per community, from the member_standing view: events a host marked you at, from the morning after. */
export async function getMyStamps(client: SupabaseClient, userId: string): Promise<Stamp[]> {
  const { data: rows } = await client
    .from("member_standing")
    .select("community_id, show_ups, streak, is_regular")
    .eq("user_id", userId);
  const attended = (rows ?? []).filter((r) => r.show_ups > 0);
  if (attended.length === 0) return [];
  const { data: communities } = await client
    .from("communities")
    .select("id, name")
    .in(
      "id",
      attended.map((r) => r.community_id),
    );
  const names = new Map((communities ?? []).map((c) => [c.id as string, c.name as string]));
  return attended
    .map((r) => ({
      communityId: r.community_id as string,
      communityName: names.get(r.community_id) ?? "A huco community",
      showUps: r.show_ups as number,
      streak: r.streak as number,
      isRegular: r.is_regular === true,
    }))
    .sort((a, b) => b.showUps - a.showUps || a.communityName.localeCompare(b.communityName));
}

export interface Interest {
  slug: string;
  label: string;
}
export interface Prompt {
  id: string;
  text: string;
}

/** The lists members pick from, in order. */
export async function getProfileOptions(client: SupabaseClient): Promise<{ interests: Interest[]; prompts: Prompt[] }> {
  const [{ data: interests }, { data: prompts }] = await Promise.all([
    client.from("interests").select("slug, label").eq("active", true).order("sort"),
    client.from("prompts").select("id, text").eq("active", true).order("sort"),
  ]);
  return { interests: (interests ?? []) as Interest[], prompts: (prompts ?? []) as Prompt[] };
}

export interface MyDetails {
  /** Only for the member's own form. Never pass it to a card. */
  birthDate: string | null;
  discoverable: boolean;
  interests: Interest[];
  prompt: { id: string; text: string; answer: string } | null;
}

export async function getMyDetails(client: SupabaseClient, userId: string): Promise<MyDetails> {
  const [{ data: own }, { data: picked }, { data: answer }] = await Promise.all([
    client.from("member_private").select("birth_date, discoverable").eq("user_id", userId).maybeSingle(),
    client.from("profile_interests").select("interests!inner(slug, label, sort)").eq("user_id", userId).eq("interests.active", true),
    client.from("prompt_answers").select("answer, prompts(id, text)").eq("user_id", userId).maybeSingle(),
  ]);
  const interests = (picked ?? []).flatMap((p) => p.interests as unknown as Interest & { sort: number });
  const prompt = answer?.prompts as unknown as Prompt | undefined;
  return {
    birthDate: (own?.birth_date as string | null) ?? null,
    discoverable: own?.discoverable !== false,
    interests: interests.sort((a, b) => a.sort - b.sort).map(({ slug, label }) => ({ slug, label })),
    prompt: prompt ? { id: prompt.id, text: prompt.text, answer: answer!.answer as string } : null,
  };
}

/** A person as others see them: an age, never a birthday. Shared by You and (sprint 08) People. */
export interface PersonCardData {
  name: string;
  age: number | null;
  profession: string | null;
  hook: string | null;
  bio: string | null;
  weekends: string | null;
  photoUrl: string | null;
  interests: Interest[];
  prompt: { text: string; answer: string } | null;
  /** Events a host marked them at, from the morning after. */
  showUps: number;
}

export function toPersonCard(profile: MyProfile, details: MyDetails, showUps: number): PersonCardData {
  return {
    name: profile.name ?? "",
    age: details.birthDate ? ageOn(details.birthDate, indiaToday()) : null,
    profession: profile.profession,
    hook: profile.hook,
    bio: profile.bio,
    weekends: profile.weekends,
    photoUrl: profile.photoUrl,
    interests: details.interests,
    prompt: details.prompt ? { text: details.prompt.text, answer: details.prompt.answer } : null,
    showUps,
  };
}

/** The five things a finished card has, and which are missing. */
export const CARD_PARTS = 5;
export function missingFromCard(card: PersonCardData): { field: ProfileField; what: string }[] {
  const parts: { field: ProfileField; what: string; done: boolean }[] = [
    { field: "photo", what: "a photo", done: Boolean(card.photoUrl) },
    { field: "hook", what: "your pitch", done: Boolean(card.hook) },
    { field: "interests", what: `${INTERESTS_FOR_CARD} interests`, done: card.interests.length >= INTERESTS_FOR_CARD },
    { field: "answer", what: "a prompt", done: Boolean(card.prompt) },
    { field: "bio", what: "a bio", done: Boolean(card.bio) },
  ];
  return parts.filter((p) => !p.done).map(({ field, what }) => ({ field, what }));
}

/** What the profile form starts with. */
export function toProfileInput(profile: MyProfile | null, details: MyDetails, prompts: Prompt[], givenName = ""): ProfileInput {
  const saved = prompts.some((p) => p.id === details.prompt?.id) ? details.prompt : null;
  return {
    name: profile?.name ?? givenName,
    hook: profile?.hook ?? "",
    weekends: profile?.weekends ?? "",
    bio: profile?.bio ?? "",
    instagram: profile?.instagram ?? "",
    linkedin: profile?.linkedin ?? "",
    showInstagram: profile?.showInstagram ?? false,
    photoPath: profile?.photoPath ?? "",
    birthDate: details.birthDate ?? "",
    profession: profile?.profession ?? "",
    interests: details.interests.map((i) => i.slug),
    promptId: saved?.id ?? prompts[0]?.id ?? "",
    answer: saved?.answer ?? "",
  };
}
