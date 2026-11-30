import "server-only";
import { publicSupabaseEnv } from "./env";

/** Is Google sign-in enabled on this Supabase project? False if the check fails. */
export async function googleEnabled(): Promise<boolean> {
  try {
    const { url, anonKey } = publicSupabaseEnv();
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const settings = (await res.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}
