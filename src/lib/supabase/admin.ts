import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicSupabaseEnv } from "./env";

/**
 * Service-role client. Bypasses RLS, so it is used only where the architecture
 * allows: webhooks, the outbox worker, cron, and signed-out analytics in /api/events.
 */
export function createAdminClient() {
  const { url } = publicSupabaseEnv();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
