import type { NextRequest } from "next/server";
import { redirectNoStore } from "@/lib/no-store";
import { createSessionClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";

export async function POST(request: NextRequest) {
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    await trackServer(supabase, user.id, "signed_out");
    await supabase.auth.signOut();
  }
  return redirectNoStore(new URL("/sign-in", request.nextUrl.origin), 303);
}
