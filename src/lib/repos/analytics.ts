import type { SupabaseClient } from "@supabase/supabase-js";
import type { AnalyticsEvent } from "@/lib/analytics/events";

export interface AnalyticsRepo {
  /** Returns false if the row was not written. Never throws. */
  record(event: AnalyticsEvent): Promise<boolean>;
}

/**
 * Writes through whichever client it is given: the person's session client
 * (RLS allows only their own user_id) or the admin client for signed-out events.
 */
export function supabaseAnalyticsRepo(client: SupabaseClient): AnalyticsRepo {
  return {
    async record(event) {
      try {
        const { error } = await client
          .from("analytics_events")
          .insert({ name: event.name, user_id: event.userId, props: event.props });
        return !error;
      } catch {
        return false;
      }
    },
  };
}

export function memoryAnalyticsRepo(rows: AnalyticsEvent[] = []): AnalyticsRepo & { rows: AnalyticsEvent[] } {
  return {
    rows,
    async record(event) {
      rows.push(event);
      return true;
    },
  };
}
