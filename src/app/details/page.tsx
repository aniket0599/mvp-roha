import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { getMyDetails, getMyProfile, getProfileOptions } from "@/lib/profile/server";
import { safeNext } from "@/lib/routes";
import { DetailsForm } from "@/components/profile/DetailsForm";
import { PageViewTracker } from "@/components/PageViewTracker";

export const metadata = { title: "About you · huco" };
export const dynamic = "force-dynamic";

/** Birthday and interests, for members from before sprint 07. "Later" shows until it's used once. */
export default async function DetailsPage({ searchParams }: { searchParams: { next?: string } }) {
  const next = safeNext(searchParams.next);
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/details?next=${next}`)}`);
  const [profile, details, options, { data: state }] = await Promise.all([
    getMyProfile(supabase, user.id),
    getMyDetails(supabase, user.id),
    getProfileOptions(supabase),
    supabase.rpc("details_state"),
  ]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col gap-8 px-5 pb-8 pt-16">
      <h1 className="display text-[64px]">About you.</h1>
      <DetailsForm
        next={next}
        canSkip={state === "needed"}
        options={options.interests}
        initial={{
          birthDate: details.birthDate ?? "",
          profession: profile?.profession ?? "",
          interests: details.interests.map((i) => i.slug),
        }}
      />
      <PageViewTracker />
    </main>
  );
}
