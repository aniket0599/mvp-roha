import Link from "next/link";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { getMyProfile, getMyStamps } from "@/lib/profile/server";
import { Avatar } from "@/components/profile/Avatar";
import { Stamps } from "@/components/profile/Stamps";

export const metadata = { title: "You · huco" };
export const dynamic = "force-dynamic";

/** You: who you are, and your standing. The show-up count is the loud thing. */
export default async function YouPage() {
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/you");
  const [profile, stamps] = await Promise.all([getMyProfile(supabase, user.id), getMyStamps(supabase, user.id)]);
  const name = profile?.name ?? "";
  const showUps = stamps.reduce((sum, s) => sum + s.showUps, 0);

  return (
    <section className="flex flex-col gap-10 px-5 pb-10 pt-12">
      <header className="flex items-center gap-4">
        <Avatar name={name} url={profile?.photoUrl ?? null} size={72} />
        <div className="min-w-0">
          <h1 className="display text-[44px]">{name}</h1>
          <p className="mt-2 text-[17px] font-medium text-moon-muted [overflow-wrap:anywhere]">{profile?.hook}</p>
          {profile?.weekends ? (
            <p className="mt-1 text-[15px] text-moon-muted [overflow-wrap:anywhere]">Find me on weekends: {profile.weekends}</p>
          ) : null}
        </div>
      </header>

      {showUps > 0 ? (
        <div className="flex flex-col gap-6">
          <p className="flex items-baseline gap-3">
            <span className="display text-[150px] leading-[0.8] text-sun">{showUps}</span>
            <span className="text-[17px] font-semibold text-moon-muted">{showUps === 1 ? "show-up" : "show-ups"}</span>
          </p>
          <Stamps stamps={stamps} />
        </div>
      ) : (
        <div className="flex flex-col items-start gap-6">
          {/* The loud thing for a new member: the stamp they haven't earned yet. */}
          <div
            aria-hidden="true"
            className="flex h-[200px] w-[200px] rotate-[-8deg] items-center justify-center rounded-full border-[3px] border-dashed border-mint"
          >
            <span className="display text-[64px] text-mint">Soon</span>
          </div>
          <p className="text-[17px] font-medium text-moon-muted">Your first stamp comes at the door.</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Link href="/you/edit" className="pill-button border-2 border-moon-muted text-moon">
          Edit profile
        </Link>
        <form action="/auth/sign-out" method="post">
          <button type="submit" className="focus-ring min-h-[48px] rounded-full px-4 text-[17px] font-semibold text-moon-muted">
            Sign out
          </button>
        </form>
      </div>
    </section>
  );
}
