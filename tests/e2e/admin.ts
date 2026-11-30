import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Test setup and inspection on the local stack only (keys from .env.local).
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export function admin(): SupabaseClient {
  return createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
}

/** A Supabase client signed in as a seeded person, for calling the APIs directly. */
export async function clientAs(email: string): Promise<SupabaseClient> {
  const { data, error } = await admin().auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  const client = createClient(url, anon, { auth: { persistSession: false } });
  const { error: verifyError } = await client.auth.verifyOtp({
    token_hash: data.properties.hashed_token,
    type: "magiclink",
  });
  if (verifyError) throw verifyError;
  return client;
}

export async function userIdByName(name: string): Promise<string> {
  const { data } = await admin().from("profiles").select("user_id").eq("name", name).single();
  return data!.user_id as string;
}

export async function eventCount(userId: string, name: string): Promise<number> {
  const { count } = await admin()
    .from("analytics_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("name", name);
  return count ?? 0;
}

export async function avatarFiles(userId: string): Promise<string[]> {
  const { data } = await admin().storage.from("avatars").list(userId);
  return (data ?? []).map((f) => f.name);
}

export const MAYA = "00000000-0000-0000-0000-000000000003";
export const E3 = "e0000000-0000-0000-0000-000000000003";
