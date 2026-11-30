import { NextResponse, type NextRequest } from "next/server";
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
  return NextResponse.redirect(new URL("/sign-in", request.nextUrl.origin), { status: 303 });
}
