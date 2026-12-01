import { requireHost } from "@/lib/auth";
import { publicSupabaseEnv } from "@/lib/supabase/env";
import { EventForm } from "@/components/event/EventForm";
import type { EventInput } from "@/lib/events/validate";

export const metadata = { title: "New event · huco" };
export const dynamic = "force-dynamic";

export default async function NewEventPage() {
  const host = await requireHost();
  const initial: EventInput = {
    id: null,
    title: "",
    date: "",
    time: "",
    area: "",
    venueName: "",
    address: "",
    hostedBy: host.name ?? "",
    description: "",
    whatToExpect: "",
    whoFor: "",
    priceRupees: "",
    upiId: "",
    capacity: "",
    approval: true,
    customQuestion: "",
    posterColor: "lilac",
    coverPath: null,
    photoPaths: [],
  };
  return (
    <main className="mx-auto flex max-w-[560px] flex-col gap-8">
      <h1 className="display text-[64px]">New event</h1>
      <EventForm
        initial={initial}
        status="draft"
        priceLocked={{ locked: false, reason: null }}
        photoBase={`${publicSupabaseEnv().url}/storage/v1/object/public/event-photos`}
        initialUrls={{ cover: null, photos: [] }}
      />
    </main>
  );
}
