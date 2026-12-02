import { NextResponse, type NextRequest } from "next/server";
import { createSessionClient } from "@/lib/supabase/server";

/**
 * A person's photo at a stable address, for whoever may see their profile. Redirects to a
 * short-lived signed URL made with the viewer's own session; never cached publicly.
 */
export async function GET(_request: NextRequest, { params }: { params: { userId: string } }) {
  const notFound = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!/^[0-9a-f-]{36}$/.test(params.userId)) return notFound();
  const client = createSessionClient();
  const { data: profile } = await client.from("profiles").select("photo_path").eq("user_id", params.userId).maybeSingle();
  if (!profile?.photo_path) return notFound();
  const { data } = await client.storage.from("avatars").createSignedUrl(profile.photo_path, 3600);
  if (!data?.signedUrl) return notFound();
  const response = NextResponse.redirect(data.signedUrl, 302);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
