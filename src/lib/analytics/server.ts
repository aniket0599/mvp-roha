import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAnalyticsRepo } from "@/lib/repos/analytics";
import type { AnalyticsEventName, AnalyticsProps } from "./events";

/** Record an event for the signed-in person from server code. Never throws. */
export async function trackServer(
  client: SupabaseClient,
  userId: string,
  name: AnalyticsEventName,
  props: AnalyticsProps = {},
): Promise<void> {
  await supabaseAnalyticsRepo(client).record({ name, userId, props });
}
