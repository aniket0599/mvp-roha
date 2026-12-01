import { notFound, redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Old-style event links go to the share link; 404 when the viewer can't see the event.
 * Outside the (member) group so its loading screen can't stream first: the redirect and
 * the 404 keep their real HTTP status (the middleware still requires sign-in).
 */
export default async function EventById({ params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/.test(params.id)) notFound();
  const { data } = await createSessionClient().from("events").select("code, status").eq("id", params.id).maybeSingle();
  if (!data || data.status !== "published") notFound();
  redirect(`/e/${data.code}`);
}
