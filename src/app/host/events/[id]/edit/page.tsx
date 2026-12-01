import Link from "next/link";
import { publicSupabaseEnv } from "@/lib/supabase/env";
import { requireHostEvent } from "@/lib/events/page-helpers";
import { EventForm } from "@/components/event/EventForm";

export const metadata = { title: "Edit event · huco" };
export const dynamic = "force-dynamic";

export default async function EditEventPage({ params }: { params: { id: string } }) {
  const { event, userId } = await requireHostEvent(params.id);
  const notCreator = event.createdBy !== userId;
  const locked = event.hasRequests || notCreator;
  const reason = event.hasRequests
    ? "Price and UPI ID are locked: people have already requested."
    : notCreator
      ? "Only the host who made this event can change the price and UPI ID."
      : null;
  return (
    <main className="mx-auto flex max-w-[560px] flex-col gap-8">
      <Link href={`/host/events/${event.id}`} className="focus-ring inline-flex min-h-[44px] items-center self-start rounded-full text-[17px] font-semibold text-moon-muted underline underline-offset-4">
        Back to the event
      </Link>
      <h1 className="display text-[64px]">Edit event</h1>
      <EventForm
        initial={event.input}
        status={event.status}
        priceLocked={{ locked, reason }}
        photoBase={`${publicSupabaseEnv().url}/storage/v1/object/public/event-photos`}
        initialUrls={{ cover: event.coverUrl, photos: event.photoUrls }}
      />
    </main>
  );
}
