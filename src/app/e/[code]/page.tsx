import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { loadEventPage } from "@/lib/events/load";
import { formatDay, formatTime } from "@/lib/events/time";
import { siteUrl } from "@/lib/site";
import { EventPage } from "@/components/event/EventPage";
import { EventViewTracker } from "@/components/event/EventViewTracker";

export const dynamic = "force-dynamic";

type Props = { params: { code: string } };

/** Public fields only: never the venue name, address or UPI ID. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await loadEventPage(createSessionClient(), { code: params.code }, "preview-guest");
  if (!event) return { title: "Not found · huco", robots: { index: false } };
  if (event.status !== "published") return { title: `${event.title} · huco`, robots: { index: false } };
  const when = event.startsAt ? `${formatDay(event.startsAt)}, ${formatTime(event.startsAt)}` : "";
  const description = [when, event.area].filter(Boolean).join(", ");
  const url = `${siteUrl()}/e/${event.code}`;
  return {
    title: `${event.title} · huco`,
    description,
    robots: { index: false, follow: false },
    openGraph: { title: event.title, description, url, type: "website", siteName: "huco" },
    twitter: { card: "summary_large_image", title: event.title, description },
  };
}

/** The guest event page and share link. Public; rendered per request with the viewer's session. */
export default async function EventByCode({ params }: Props) {
  const event = await loadEventPage(createSessionClient(), { code: params.code }, "viewer");
  // Drafts and cancelled events only exist for their hosts: RLS returns nothing to others.
  if (!event) notFound();
  return (
    <main className="mx-auto min-h-dvh max-w-[560px] px-5 pb-16 pt-6">
      <EventPage event={event} />
      <EventViewTracker eventId={event.id} />
    </main>
  );
}
