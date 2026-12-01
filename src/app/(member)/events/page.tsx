import Link from "next/link";
import { createSessionClient } from "@/lib/supabase/server";
import { eventPhotoUrl } from "@/lib/events/load";
import type { PosterColor } from "@/lib/events/types";
import { Poster } from "@/components/event/Poster";
import { EmptyScreen } from "@/components/EmptyScreen";

export const metadata = { title: "Events · huco" };
export const dynamic = "force-dynamic";

/** Upcoming published events in Gurgaon, soonest first, as posters. */
export default async function EventsPage() {
  const { data: events } = await createSessionClient()
    .from("events")
    .select("id, code, title, starts_at, area, price_paise, poster_color, cover_path")
    .eq("status", "published")
    .gt("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true });

  if (!events || events.length === 0) {
    return <EmptyScreen title="Soon." line="Gurgaon's next events land here." />;
  }

  return (
    <section className="flex flex-col gap-8 px-5 pb-10 pt-10">
      <h1 className="display text-[64px]">What&apos;s on</h1>
      <ul className="flex flex-col gap-8">
        {events.map((e) => (
          <li key={e.id}>
            <Link href={`/e/${e.code}`} className="focus-ring block rounded-poster">
              <Poster
                title={e.title}
                startsAt={e.starts_at}
                pricePaise={e.price_paise}
                posterColor={(e.poster_color ?? "lilac") as PosterColor}
                coverUrl={e.cover_path ? eventPhotoUrl(e.cover_path) : null}
                size="card"
              />
              {e.area ? <p className="mt-3 break-words text-[17px] font-semibold text-moon">{e.area}</p> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
