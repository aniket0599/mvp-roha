/** Member-only routes. Signed-out visits go to /sign-in?next=… The home page (/) is public. */
export const MEMBER_ROUTES = ["/events", "/waves", "/you"] as const;

export function isMemberRoute(path: string): boolean {
  return MEMBER_ROUTES.some((r) => path === r || path.startsWith(`${r}/`));
}

export function isHostRoute(path: string): boolean {
  return path === "/host" || path.startsWith("/host/");
}

export const HOST_APPLY = "/host/apply";

/** First run: 18+ and the profile step. Every member and host route waits on it. */
export const WELCOME = "/welcome";

/** Birthday and interests, asked once of members from before sprint 07 ("Later" works once). */
export const DETAILS = "/details";

/** Only same-site relative paths are allowed as a return destination. */
export function safeNext(next: string | null | undefined, fallback = "/events"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  try {
    const parsed = new URL(next, "http://huco.invalid");
    if (parsed.origin !== "http://huco.invalid") return fallback;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return fallback;
  }
}
