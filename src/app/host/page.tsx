import Link from "next/link";
import { createSessionClient } from "@/lib/supabase/server";
import { requireHost } from "@/lib/auth";
import { loadDashboard } from "@/lib/events/host";
import { formatDay, formatTime } from "@/lib/events/time";
import { Poster } from "@/components/event/Poster";

export const metadata = { title: "Your events · huco" };
export const dynamic = "force-dynamic";

export default async function HostHome() {
  const host = await requireHost();
  const events = await loadDashboard(createSessionClient(), host.userId);

  if (events.length === 0) {
    return (
      <main className="flex min-h-[80dvh] flex-col justify-end">
        <h1 className="display text-[88px]">Your first event.</h1>
        <Link href="/host/events/new" className="pill-button mt-8 self-start bg-sun text-ink-on-sun">
          Create an event
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-[64px]">Your events</h1>
        <Link href="/host/events/new" className="pill-button bg-sun text-ink-on-sun">
          Create an event
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((e) => (
          <li key={e.id}>
            <Link href={`/host/events/${e.id}`} className="focus-ring block rounded-poster">
              <Poster title={e.title} startsAt={e.startsAt} pricePaise={e.pricePaise} posterColor={e.posterColor} coverUrl={e.coverUrl} size="card" />
              <p className="mt-3 text-[17px] font-semibold text-moon">
                {e.status === "draft" ? "Draft" : e.status === "cancelled" ? "Cancelled" : "Published"}
                {e.startsAt ? `, ${formatDay(e.startsAt)} ${formatTime(e.startsAt)}` : ""}
              </p>
              <p className="text-[15px] font-medium text-moon-muted">
                {e.waiting} waiting, {e.toCheck > 0 ? `${e.toCheck} to check, ` : ""}{e.going} going{e.capacity ? ` of ${e.capacity}` : ""}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
