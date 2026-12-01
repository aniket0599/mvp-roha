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

/** Signs a browser page in as a seeded person without the mail catcher (local only). */
export async function signInAs(page: import("@playwright/test").Page, email: string, next = "/events"): Promise<void> {
  // Tests run in parallel; a new link for the same person can use up one still in flight,
  // so try again when the callback reports the link as used.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await admin().auth.admin.generateLink({ type: "magiclink", email });
    if (error) throw error;
    await page.goto(
      `/auth/callback?next=${encodeURIComponent(next)}&token_hash=${data.properties.hashed_token}&type=magiclink`,
    );
    if (!page.url().includes("/sign-in?error=link")) return;
  }
  throw new Error(`could not sign in ${email}`);
}

export const E9 = "e0000000-0000-0000-0000-000000000009";
export const E2 = "e0000000-0000-0000-0000-000000000002";
export const E9_VENUE = "Kettle & Quince Café";
export const E9_ADDRESS = "IVYLANE77";
export const E9_UPI = "hana.e9@okaxis";

export async function codeOf(eventId: string): Promise<string> {
  const { data } = await admin().from("events").select("code").eq("id", eventId).single();
  return data!.code as string;
}
