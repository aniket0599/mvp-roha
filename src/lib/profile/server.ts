import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const AVATARS = "avatars";
/** Signed photo URLs, made with the viewer's own session, last at most an hour. */
export const PHOTO_URL_SECONDS = 3600;

export interface MyProfile {
  userId: string;
  name: string | null;
  hook: string | null;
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
  const { data } = await client
    .from("profiles")
    .select("user_id, name, hook, photo_path, adult_confirmed_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return null;
  return {
    userId: data.user_id,
    name: data.name,
    hook: data.hook,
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

/** Standing per community, from the member_standing view (computed from check_ins). */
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
