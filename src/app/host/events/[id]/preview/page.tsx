import Link from "next/link";
import { notFound } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { loadEventPage } from "@/lib/events/load";
import { requireHostEvent } from "@/lib/events/page-helpers";
import { siteUrl } from "@/lib/site";
import { EventPage } from "@/components/event/EventPage";
import { PreviewFrame } from "@/components/event/PreviewFrame";
import { ShareButtons } from "@/components/event/ShareButtons";

export const metadata = { title: "Preview · huco", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * The host sees the event exactly as guests will: the same EventPage component and the
 * same loader as /e/<code>. "As a guest" drops the venue on the server, not with CSS.
 */
export default async function PreviewPage({ params, searchParams }: { params: { id: string }; searchParams: { as?: string } }) {
  const { event: hostEvent } = await requireHostEvent(params.id);
  const asIn = searchParams.as === "in";
  const event = await loadEventPage(createSessionClient(), { id: hostEvent.id }, asIn ? "preview-in" : "preview-guest");
  if (!event) notFound();
  const tab = (active: boolean) =>
    `focus-ring flex min-h-[44px] items-center rounded-full px-4 text-[15px] font-semibold ${active ? "bg-night text-moon" : "text-deep-lilac"}`;

  return (
    <main className="mx-auto flex max-w-[560px] flex-col gap-6">
      {/* Whole-pixel line heights throughout the bar, so the guest page below always starts on
          a whole pixel: a half-pixel offset re-anti-aliases every text edge, and the preview
          must look exactly like the guest page. */}
      <div className="flex flex-col gap-4 rounded-[22px] bg-moon p-4 leading-6 text-deep-lilac">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[17px] font-bold leading-6">Preview: this is what guests see</p>
          <Link href={`/host/events/${event.id}/edit`} className="focus-ring inline-flex min-h-[44px] items-center rounded-full px-3 text-[15px] font-semibold underline underline-offset-4">
            Edit
          </Link>
        </div>
        <nav aria-label="Preview as" className="flex gap-1 self-start rounded-full bg-lilac/40 p-1">
          <Link href={`/host/events/${event.id}/preview?as=guest`} aria-current={!asIn ? "page" : undefined} className={tab(!asIn)}>
            As a guest
          </Link>
          <Link href={`/host/events/${event.id}/preview?as=in`} aria-current={asIn ? "page" : undefined} className={tab(asIn)}>
            Once they&apos;re in
          </Link>
        </nav>
        {event.status === "published" ? (
          <ShareButtons url={`${siteUrl()}/e/${event.code}`} title={event.title} eventId={event.id} />
        ) : (
          <Link href={`/host/events/${event.id}/edit`} className="pill-button self-start bg-night text-moon">
            Publish from the editor
          </Link>
        )}
      </div>
      <PreviewFrame eventId={event.id}>
        <EventPage event={event} />
      </PreviewFrame>
    </main>
  );
}
