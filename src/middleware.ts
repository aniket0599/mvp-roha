import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { DETAILS, HOST_APPLY, WELCOME, isHostRoute, isMemberRoute, safeNext } from "@/lib/routes";

/**
 * Refreshes the Supabase session on every request and guards routes:
 * - signed out, member, host or welcome route → /sign-in?next=<path>
 * - signed in but not through first run (18+ and profile) → /welcome?next=<path>
 * - signed in, missing a birthday or interests, "Later" not used, opening a member or event page → /details?next=<path>
 * - signed in, /host/* without profiles.is_host → /host/apply
 * Everything else (home, privacy, terms, sign-in, auth callback, /api/events, manifest, sw.js, brand) is public.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getUser() validates the token with Supabase and refreshes it when expired.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const here = `${path}${request.nextUrl.search}`;
  const isWelcome = path === WELCOME;
  const guarded = isMemberRoute(path) || isHostRoute(path) || isWelcome || path === DETAILS;

  const redirectTo = (target: string) => {
    const url = request.nextUrl.clone();
    const [pathname, search = ""] = target.split("?");
    url.pathname = pathname;
    url.search = search ? `?${search}` : "";
    const redirect = NextResponse.redirect(url);
    redirect.headers.set("Cache-Control", "no-store");
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!user) {
    // Saving a form after being signed out: the action answers, so the form can send them to sign in.
    if (request.headers.has("next-action") && [WELCOME, DETAILS, "/you", "/you/edit"].includes(path)) return response;
    return guarded ? redirectTo(`/sign-in?next=${encodeURIComponent(here)}`) : response;
  }

  if (path === "/sign-in") return redirectTo(safeNext(request.nextUrl.searchParams.get("next")));
  // Event pages are public, but a signed-in person finishes first run (18+, profile) first.
  const eventPage = path.startsWith("/e/");
  if (!guarded && !eventPage) return response;

  // Read on every request, so a dashboard flip of is_host or a finished profile applies at once.
  const [{ data: profile }, { data: details }] = await Promise.all([
    supabase.from("profiles").select("is_host, adult_confirmed_at, name, hook").eq("user_id", user.id).maybeSingle(),
    isHostRoute(path) ? { data: null } : supabase.rpc("details_state"),
  ]);
  const firstRunDone = Boolean(profile?.adult_confirmed_at && profile.name && profile.hook);

  if (isWelcome) {
    // Done already (a refresh or the back button): straight to Events, not back into the flow.
    return firstRunDone ? redirectTo("/events") : response;
  }
  if (!firstRunDone) return redirectTo(`${WELCOME}?next=${encodeURIComponent(here)}`);
  if (path === DETAILS) {
    return details === "done" ? redirectTo(safeNext(request.nextUrl.searchParams.get("next"))) : response;
  }
  // Only when opening a page, never while one is saving something.
  const opening = request.method === "GET" && (isMemberRoute(path) || /^\/e\/[^/]+$/.test(path));
  if (opening && details === "needed") return redirectTo(`${DETAILS}?next=${encodeURIComponent(here)}`);
  if (eventPage) return response;

  if (isHostRoute(path)) {
    const isHost = profile?.is_host === true;
    if (!isHost && path !== HOST_APPLY) return redirectTo(HOST_APPLY);
    if (isHost && path === HOST_APPLY) return redirectTo("/host");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|brand/|offline.html).*)"],
};
