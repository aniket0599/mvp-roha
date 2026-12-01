import { NextResponse } from "next/server";

/**
 * A redirect browsers never cache. Auth redirects change with sign-in state, so a cached
 * one can bounce forever against a live one (sprint 01 B4).
 */
export function redirectNoStore(url: URL | string, status = 307): NextResponse {
  const response = NextResponse.redirect(url, status);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
