import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { avatarUrl } from "@/lib/events/load";
import { instagramUrl } from "@/lib/profile/social";
import { Avatar } from "@/components/profile/Avatar";
import { VerifiedBadge } from "@/components/event/EventPage";
import { HostProfileViewTracker } from "@/components/event/HostProfileViewTracker";

export const dynamic = "force-dynamic";

type Props = { params: { id: string } };

type Host = {
  user_id: string;
  name: string | null;
  photo_path: string | null;
  pitch: string | null;
  bio: string | null;
  instagram: string | null;
  events_hosted: number;
  show_ups: number;
};

/** Only verified hosts have a public profile (host_profiles); anyone else is a 404. */
async function loadHost(id: string): Promise<Host | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await createSessionClient()
    .from("host_profiles")
    .select("user_id, name, photo_path, pitch, bio, instagram, events_hosted, show_ups")
    .eq("user_id", id)
    .maybeSingle();
  return (data as Host | null) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const host = await loadHost(params.id);
  if (!host) return { title: "Not found · huco", robots: { index: false } };
  return { title: `${host.name ?? "Host"} · huco`, description: host.pitch ?? undefined, robots: { index: false } };
}

/** A host's public profile: the loud thing is the show-ups their events have had. */
export default async function HostProfilePage({ params }: Props) {
  const host = await loadHost(params.id);
  if (!host) notFound();
  const name = host.name ?? "Your host";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[520px] flex-col gap-8 px-5 pb-12 pt-12">
      <header className="flex flex-col items-start gap-4">
        <Avatar name={name} url={host.photo_path ? avatarUrl(host.user_id) : null} size={112} />
        <h1 className="display break-words text-[72px]">{name}</h1>
        <div className="flex flex-col items-start gap-2">
          <VerifiedBadge />
          <p className="text-[15px] font-medium text-moon-muted">Verified by huco. We&apos;ve met this host.</p>
        </div>
      </header>

      {host.pitch ? <p className="text-[20px] font-semibold leading-snug text-moon [overflow-wrap:anywhere]">{host.pitch}</p> : null}

      <dl className="flex gap-10">
        <div className="flex flex-col-reverse">
          <dt className="text-[15px] font-semibold text-moon-muted">{host.events_hosted === 1 ? "event hosted" : "events hosted"}</dt>
          <dd className="display text-[88px] leading-[0.8] text-sun">{host.events_hosted}</dd>
        </div>
        <div className="flex flex-col-reverse">
          <dt className="text-[15px] font-semibold text-moon-muted">{host.show_ups === 1 ? "guest show-up" : "guest show-ups"}</dt>
          <dd className="display text-[88px] leading-[0.8] text-mint">{host.show_ups}</dd>
        </div>
      </dl>

      {host.bio ? <p className="whitespace-pre-line text-[17px] leading-relaxed text-moon [overflow-wrap:anywhere]">{host.bio}</p> : null}

      {host.instagram ? (
        <a
          href={instagramUrl(host.instagram)}
          target="_blank"
          rel="noopener noreferrer"
          className="pill-button self-start border-2 border-moon-muted text-moon"
        >
          @{host.instagram} on Instagram
        </a>
      ) : null}
      <HostProfileViewTracker hostId={host.user_id} />
    </main>
  );
}
