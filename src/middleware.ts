import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { HOST_APPLY, isHostRoute, isMemberRoute, safeNext } from "@/lib/routes";

/**
 * Refreshes the Supabase session on every request and guards routes:
 * - signed out, member or host route → /sign-in?next=<path>
 * - signed in, /host/* without profiles.is_host → /host/apply
 * Everything else (sign-in, auth callback, /api/events, manifest, sw.js, icons) is public.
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
  const guarded = isMemberRoute(path) || isHostRoute(path);

  const redirectTo = (target: string) => {
    const url = request.nextUrl.clone();
    const [pathname, search = ""] = target.split("?");
    url.pathname = pathname;
    url.search = search ? `?${search}` : "";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!user) {
    if (guarded) {
      const next = `${path}${request.nextUrl.search}`;
      return redirectTo(`/sign-in?next=${encodeURIComponent(next)}`);
    }
    return response;
  }

  if (isHostRoute(path)) {
    // Read on every request, so a dashboard flip of is_host applies at once.
    const { data } = await supabase.from("profiles").select("is_host").eq("user_id", user.id).maybeSingle();
    const isHost = data?.is_host === true;
    if (!isHost && path !== HOST_APPLY) return redirectTo(HOST_APPLY);
    if (isHost && path === HOST_APPLY) return redirectTo("/host");
  }

  if (path === "/sign-in") return redirectTo(safeNext(request.nextUrl.searchParams.get("next")));

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/).*)"],
};
