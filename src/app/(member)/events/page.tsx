import Link from "next/link";
import { createSessionClient } from "@/lib/supabase/server";
import { eventPhotoUrl } from "@/lib/events/load";
import { formatShortDate } from "@/lib/events/time";
import type { PosterColor } from "@/lib/events/types";
import { Poster } from "@/components/event/Poster";
import { EmptyScreen } from "@/components/EmptyScreen";

export const metadata = { title: "Events · huco" };
export const dynamic = "force-dynamic";

const FIELDS = "id, code, title, starts_at, area, price_paise, poster_color, cover_path";
const PAST_LIMIT = 12;
const SWATCH: Record<PosterColor, string> = { lilac: "bg-lilac", mint: "bg-mint", sun: "bg-sun" };

type Row = {
  id: string;
  code: string;
  title: string;
  starts_at: string | null;
  area: string | null;
  price_paise: number;
  poster_color: string | null;
  cover_path: string | null;
};

/**
 * Upcoming published events in Gurgaon, soonest first, as posters. Below them, quietly,
 * the events that have happened, most recent first.
 */
export default async function EventsPage() {
  const supabase = createSessionClient();
  const now = new Date().toISOString();
  const [{ data: upcoming }, { data: past }] = await Promise.all([
    supabase.from("events").select(FIELDS).eq("status", "published").gt("starts_at", now).order("starts_at", { ascending: true }),
    supabase
      .from("events")
      .select(FIELDS)
      .eq("status", "published")
      .lte("starts_at", now)
      .order("starts_at", { ascending: false })
      .limit(PAST_LIMIT),
  ]);
  const next = (upcoming ?? []) as Row[];
  const happened = (past ?? []) as Row[];

  if (next.length === 0 && happened.length === 0) {
    return <EmptyScreen title="Soon." line="Gurgaon's next events land here." />;
  }

  return (
    <section className="flex flex-col gap-8 px-5 pb-10 pt-10">
      {next.length > 0 ? (
        <>
          <h1 className="display text-[64px]">What&apos;s on</h1>
          <ul className="flex flex-col gap-8">
            {next.map((e) => (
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
        </>
      ) : (
        <div className="pt-6">
          <h1 className="display text-[76px] text-moon">Soon.</h1>
          <p className="mt-5 max-w-[30ch] text-[17px] font-medium text-moon-muted">Gurgaon&apos;s next events land here.</p>
        </div>
      )}

      {happened.length > 0 ? (
        <section aria-labelledby="happened" className="mt-6 flex flex-col gap-4">
          <h2 id="happened" className="display text-[40px] text-moon-muted">
            Happened
          </h2>
          <ul className="flex flex-col gap-3">
            {happened.map((e) => (
              <li key={e.id}>
                <Link href={`/e/${e.code}`} className="focus-ring flex min-h-[64px] items-center gap-4 rounded-[18px] bg-night-raised p-3">
                  {e.cover_path ? (
                    // eslint-disable-next-line @next/next/no-img-element -- public Storage URL
                    <img src={eventPhotoUrl(e.cover_path)} alt="" className="h-14 w-14 shrink-0 rounded-[12px] object-cover" />
                  ) : (
                    <span aria-hidden="true" className={`h-14 w-14 shrink-0 rounded-[12px] ${SWATCH[(e.poster_color ?? "lilac") as PosterColor] ?? "bg-lilac"}`} />
                  )}
                  <span className="flex min-w-0 flex-col">
                    <span className="break-words text-[17px] font-semibold text-moon">{e.title}</span>
                    <span className="break-words text-[15px] font-medium text-moon-muted">
                      {[e.starts_at ? formatShortDate(e.starts_at) : null, e.area].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}
