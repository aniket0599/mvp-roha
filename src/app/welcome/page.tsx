import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/profile/server";
import { safeNext } from "@/lib/routes";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { PageViewTracker } from "@/components/PageViewTracker";
import { LegalAgreement } from "@/components/legal/LegalPage";
import { confirmAdult, declineAdult } from "./actions";

export const metadata = { title: "Welcome · huco" };
export const dynamic = "force-dynamic";

/** First run: the 18+ question, then one profile step. */
export default async function WelcomePage({ searchParams }: { searchParams: { next?: string } }) {
  const next = safeNext(searchParams.next);
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/welcome?next=${next}`)}`);
  const profile = await getMyProfile(supabase, user.id);

  if (!profile?.adultConfirmed) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-end px-5 pb-12 pt-16">
        <h1 className="display text-[88px]">Are you 18 or older?</h1>
        <div className="mt-10 flex flex-col gap-3">
          <form action={confirmAdult}>
            <input type="hidden" name="next" value={next} />
            <button type="submit" className="pill-button w-full bg-sun text-ink-on-sun">
              I&apos;m 18 or older
            </button>
          </form>
          <form action={declineAdult}>
            <input type="hidden" name="next" value={next} />
            <button type="submit" className="pill-button w-full border-2 border-moon-muted text-moon">
              I&apos;m not
            </button>
          </form>
          <LegalAgreement className="px-6 text-center" />
        </div>
        <PageViewTracker />
      </main>
    );
  }

  // Only the given name from Google, never the family name or the Google photo.
  const givenName = typeof user.user_metadata?.given_name === "string" ? user.user_metadata.given_name.slice(0, 40) : "";

  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-end gap-8 px-5 pb-12 pt-16">
      <h1 className="display text-[76px]">Who&apos;s coming?</h1>
      <ProfileForm
        mode="welcome"
        userId={user.id}
        next={next}
        host={profile.isHost ? { bio: profile.bio ?? "", showInstagram: profile.showInstagram } : undefined}
        initial={{
          name: profile.name ?? givenName,
          hook: profile.hook ?? "",
          weekends: profile.weekends ?? "",
          instagram: profile.instagram ?? "",
          linkedin: profile.linkedin ?? "",
          photoPath: profile.photoPath,
          photoUrl: profile.photoUrl,
        }}
      />
      <PageViewTracker />
    </main>
  );
}
