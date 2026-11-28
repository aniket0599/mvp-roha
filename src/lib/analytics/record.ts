import type { AnalyticsRepo } from "@/lib/repos/analytics";
import { parseAnalyticsBody } from "./events";

export type RecordResult = { status: 202 } | { status: 400 } | { status: 500 };

/**
 * The /api/events rule, kept free of HTTP and Supabase so it can be tested:
 * signed in → the person's own repo and id; signed out → server repo, null id.
 */
export async function recordFromBody(
  raw: string,
  who: { userId: string; repo: AnalyticsRepo } | { userId: null; repo: AnalyticsRepo },
): Promise<RecordResult> {
  const parsed = parseAnalyticsBody(raw);
  if (!parsed) return { status: 400 };
  const ok = await who.repo.record({ name: parsed.name, props: parsed.props, userId: who.userId });
  return ok ? { status: 202 } : { status: 500 };
}
