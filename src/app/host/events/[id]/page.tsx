import Link from "next/link";
import { createSessionClient } from "@/lib/supabase/server";
import { loadRequests, type RequestRow } from "@/lib/events/host";
import { requireHostEvent } from "@/lib/events/page-helpers";
import { formatDay, formatTime } from "@/lib/events/time";
import { siteUrl } from "@/lib/site";
import { Avatar } from "@/components/profile/Avatar";
import { ShareButtons } from "@/components/event/ShareButtons";

export const metadata = { title: "Event · huco" };
export const dynamic = "force-dynamic";

const rupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Person({ row, detail }: { row: RequestRow; detail: boolean }) {
  return (
    <li className="flex gap-4 rounded-[22px] bg-night-raised p-4">
      <Avatar name={row.name} url={row.photoUrl} size={56} />
      <div className="min-w-0 flex-1">
        <p className="text-[17px] font-semibold text-moon">{row.name}</p>
        {detail && row.answer ? <p className="mt-1 break-words text-[15px] text-moon-muted">{row.answer}</p> : null}
        {detail && row.amountPaise !== null ? (
          <p className="mt-2 text-[15px] font-semibold text-moon">
            {rupees(row.amountPaise)}
            {row.reference ? <span className="ml-3 tabular-nums text-moon-muted">UPI ref {row.reference}</span> : null}
          </p>
        ) : null}
      </div>
    </li>
  );
}

export default async function HostEventPage({ params }: { params: { id: string } }) {
  const { event } = await requireHostEvent(params.id);
  const { waiting, going } = await loadRequests(createSessionClient(), event.id);
  const startsAt = event.input.date ? new Date(`${event.input.date}T${event.input.time}:00+05:30`).toISOString() : null;

  return (
    <main className="flex flex-col gap-10">
      <Link href="/host" className="focus-ring inline-flex min-h-[44px] items-center self-start rounded-full text-[17px] font-semibold text-moon-muted underline underline-offset-4">
        Your events
      </Link>
      <header className="flex flex-col gap-4">
        <p className="text-[17px] font-semibold text-moon-muted">
          {event.status === "draft" ? "Draft" : "Published"}
          {startsAt ? `, ${formatDay(startsAt)} ${formatTime(startsAt)}` : ""}
        </p>
        <h1 className="display break-words text-[64px]">{event.input.title}</h1>
        <div className="flex flex-wrap gap-3">
          <Link href={`/host/events/${event.id}/edit`} className="pill-button border-2 border-moon-muted text-moon">
            Edit
          </Link>
          <Link href={`/host/events/${event.id}/preview`} className="pill-button border-2 border-moon-muted text-moon">
            Preview
          </Link>
        </div>
        {event.status === "published" ? (
          <ShareButtons url={`${siteUrl()}/e/${event.code}`} title={event.input.title} eventId={event.id} />
        ) : null}
      </header>

      <section aria-labelledby="requests" className="flex flex-col gap-4">
        <h2 id="requests" className="display text-[40px] text-mint">
          Requests {waiting.length > 0 ? waiting.length : ""}
        </h2>
        {waiting.length === 0 ? (
          <p className="text-[17px] text-moon-muted">No requests yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {waiting.map((r) => (
              <Person key={r.id} row={r} detail />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="going" className="flex flex-col gap-4">
        <h2 id="going" className="display text-[40px] text-mint">
          Going {going.length}
          {event.input.capacity ? ` of ${event.input.capacity}` : ""}
        </h2>
        {going.length === 0 ? (
          <p className="text-[17px] text-moon-muted">Nobody yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {going.map((r) => (
              <Person key={r.id} row={r} detail={false} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
