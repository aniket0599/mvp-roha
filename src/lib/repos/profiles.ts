import type { SupabaseClient } from "@supabase/supabase-js";

export interface ProfileSummary {
  userId: string;
  name: string | null;
  isHost: boolean;
}

export interface ProfilesRepo {
  get(userId: string): Promise<ProfileSummary | null>;
}

export function supabaseProfilesRepo(client: SupabaseClient): ProfilesRepo {
  return {
    async get(userId) {
      const { data, error } = await client
        .from("profiles")
        .select("user_id, name, is_host")
        .eq("user_id", userId)
        .maybeSingle();
      if (error || !data) return null;
      return { userId: data.user_id, name: data.name, isHost: data.is_host === true };
    },
  };
}

export function memoryProfilesRepo(profiles: ProfileSummary[] = []): ProfilesRepo {
  return {
    async get(userId) {
      return profiles.find((p) => p.userId === userId) ?? null;
    },
  };
}
