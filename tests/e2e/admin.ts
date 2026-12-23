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

const HANA_ID = "00000000-0000-0000-0000-000000000001";
const C1 = "c0000000-0000-0000-0000-000000000001";

/** A fresh published event by Hana, so a test's joins don't disturb the seed or other tests. */
export async function createEvent(opts: {
  title: string;
  pricePaise: number;
  capacity?: number;
  approval?: "host" | "auto";
  question?: string | null;
}): Promise<{ id: string; code: string }> {
  const db = admin();
  const id = crypto.randomUUID();
  // Later than every seeded event, so test events never reorder the seeded list.
  const startsAt = new Date(Date.now() + 20 * 86400000).toISOString();
  const { error } = await db.from("events").insert({
    id,
    community_id: C1,
    created_by: HANA_ID,
    title: opts.title,
    starts_at: startsAt,
    area: "Sector 29",
    capacity: opts.capacity ?? 15,
    approval: opts.approval ?? "host",
    price_paise: opts.pricePaise,
    status: "draft",
    hosted_by: "Hana",
    what_to_expect: "Good food.",
    custom_question: opts.question ?? null,
  });
  if (error) throw error;
  await db.from("event_private").insert({ event_id: id, venue_name: `Venue ${opts.title}`, address: `Address ${opts.title}` });
  if (opts.pricePaise > 0) await db.from("event_payment_details").insert({ event_id: id, upi_id: "hana.test@okaxis" });
  const { error: pubError } = await db.from("events").update({ status: "published" }).eq("id", id);
  if (pubError) throw pubError;
  return { id, code: await codeOf(id) };
}

/** A member from before sprint 07: name and pitch, no birthday, no interests, "Later" not used. */
export async function createOldMember(prefix: string): Promise<{ id: string; email: string; name: string }> {
  const db = admin();
  const tag = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const email = `${prefix}-${tag}@huco.test`;
  const name = `Old${tag.slice(-7)}`;
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const id = data.user.id;
  const { error: e2 } = await db
    .from("profiles")
    .update({ name, hook: "Repairs old radios", adult_confirmed_at: new Date().toISOString() })
    .eq("user_id", id);
  if (e2) throw e2;
  return { id, email, name };
}

/** The same, with a birthday and interests. */
export async function createMember(prefix: string, interests = ["baking"]): Promise<{ id: string; email: string; name: string }> {
  const member = await createOldMember(prefix);
  const me = await clientAs(member.email);
  const { error } = await me.rpc("save_details", { p_birth_date: "1998-03-14", p_profession: null, p_interests: interests });
  if (error) throw error;
  return member;
}
