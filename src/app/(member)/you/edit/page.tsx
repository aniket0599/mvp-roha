import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/profile/server";
import { ProfileForm } from "@/components/profile/ProfileForm";

export const metadata = { title: "Edit profile · huco" };
export const dynamic = "force-dynamic";

export default async function EditProfilePage() {
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/you/edit");
  const profile = await getMyProfile(supabase, user.id);

  return (
    <section className="flex flex-col gap-8 px-5 pb-10 pt-16">
      <h1 className="display text-[64px]">Edit profile</h1>
      <ProfileForm
        mode="edit"
        userId={user.id}
        host={profile?.isHost ? { bio: profile.bio ?? "", showInstagram: profile.showInstagram } : undefined}
        initial={{
          name: profile?.name ?? "",
          hook: profile?.hook ?? "",
          weekends: profile?.weekends ?? "",
          instagram: profile?.instagram ?? "",
          linkedin: profile?.linkedin ?? "",
          photoPath: profile?.photoPath ?? null,
          photoUrl: profile?.photoUrl ?? null,
        }}
      />
    </section>
  );
}
