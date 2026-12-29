import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { getMyDetails, getMyProfile, getProfileOptions, toProfileInput } from "@/lib/profile/server";
import { ProfileForm } from "@/components/profile/ProfileForm";

export const metadata = { title: "Edit profile · huco" };
export const dynamic = "force-dynamic";

export default async function EditProfilePage() {
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/you/edit");
  const [profile, details, options] = await Promise.all([
    getMyProfile(supabase, user.id),
    getMyDetails(supabase, user.id),
    getProfileOptions(supabase),
  ]);

  return (
    <section className="flex flex-col gap-8 px-5 pb-10 pt-16">
      <h1 className="display text-[64px]">Edit profile</h1>
      <ProfileForm
        mode="edit"
        userId={user.id}
        isHost={profile?.isHost ?? false}
        photoUrl={profile?.photoUrl ?? null}
        initial={toProfileInput(profile, details, options.prompts)}
        options={options}
      />
    </section>
  );
}
