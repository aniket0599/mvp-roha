import Link from "next/link";
import { createSessionClient } from "@/lib/supabase/server";
import { loadRequests, type RequestRow } from "@/lib/events/host";
import { instagramUrl } from "@/lib/profile/social";
import { requireHostEvent } from "@/lib/events/page-helpers";
import { formatDay, formatTime } from "@/lib/events/time";
import { siteUrl } from "@/lib/site";
import { Avatar } from "@/components/profile/Avatar";
import { ShareButtons } from "@/components/event/ShareButtons";
import { RequestActions } from "@/components/event/RequestActions";
import { ScreenshotButton } from "@/components/event/ScreenshotButton";
import { rupees } from "@/lib/events/upi";

export const metadata = { title: "Event · huco" };
export const dynamic = "force-dynamic";

/** Hours since approval, for guests who haven't paid yet (no automatic timer: the host decides). */
function sinceApproval(approvedAt: string | null): string | null {
  if (!approvedAt) return null;
  const hours = Math.floor((Date.now() - Date.parse(approvedAt)) / 3_600_000);
  return hours < 1 ? "Approved under an hour ago" : `Approved ${hours} ${hours === 1 ? "hour" : "hours"} ago`;
}

const linkClass = "focus-ring inline-flex min-h-[44px] items-center rounded-full text-[15px] font-semibold text-moon underline underline-offset-4";

function Person({ row, actions }: { row: RequestRow; actions?: React.ReactNode }) {
  const showLinks = row.status !== "in";
  return (
    <li className="flex gap-4 rounded-[22px] bg-night-raised p-4">
      <Avatar name={row.name} url={row.photoUrl} size={56} />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <p className="text-[17px] font-semibold text-moon">{row.name}</p>
        {row.hook ? <p className="text-[15px] text-moon-muted">{row.hook}</p> : null}
        {row.weekends ? <p className="text-[15px] text-moon-muted">Find me on weekends: {row.weekends}</p> : null}
        {row.answer ? <p className="mt-2 text-[15px] text-moon">&ldquo;{row.answer}&rdquo;</p> : null}
        {showLinks ? (
          row.instagram || row.linkedin ? (
            <p className="mt-1 flex flex-wrap gap-x-5">
              {row.instagram ? (
                <a href={instagramUrl(row.instagram)} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  @{row.instagram} on Instagram
                </a>
              ) : null}
              {row.linkedin ? (
                <a href={row.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  LinkedIn
                </a>
              ) : null}
            </p>
          ) : (
            <p className="mt-1 text-[15px] text-moon-muted">No links added</p>
          )
        ) : null}
        {row.status === "approved_unpaid" ? <p className="mt-2 text-[15px] font-semibold text-sun">{sinceApproval(row.approvedAt)}</p> : null}
        {row.status === "declined" || row.status === "released" ? (
          <p className="mt-2 text-[15px] font-semibold text-moon-muted">{row.status === "declined" ? "Declined" : "Seat released"}</p>
        ) : null}
        {row.status === "payment_submitted" && row.amountPaise !== null ? (
          <p className="mt-2 text-[15px] font-semibold text-moon">
            They say they paid {rupees(row.amountPaise)}
            {row.reference ? <span className="ml-3 tabular-nums text-moon-muted">UPI ref {row.reference}</span> : null}
          </p>
        ) : null}
        {row.status === "payment_submitted" && row.screenshotUrl ? <ScreenshotButton url={row.screenshotUrl} name={row.name} /> : null}
        {actions ? <div className="mt-3">{actions}</div> : null}
      </div>
    </li>
  );
}

function Group({ id, title, rows, empty, children }: { id: string; title: string; rows: RequestRow[]; empty: string; children: (r: RequestRow) => React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      {/* Inline, so on a phone the count follows the last word instead of floating apart. */}
      <h2 id={id} className="display text-[40px] text-mint">
        {title} <span className="text-sun">{rows.length}</span>
      </h2>
      {rows.length === 0 ? <p className="text-[17px] text-moon-muted">{empty}</p> : <ul className="flex flex-col gap-3">{rows.map(children)}</ul>}
    </section>
  );
}

export default async function HostEventPage({ params }: { params: { id: string } }) {
  const { event, userId } = await requireHostEvent(params.id);
  const client = createSessionClient();
  const groups = await loadRequests(client, event.id);
  // Only a host (is_host, role host) decides; cohosts are paused (sprint 02 decision 4).
  const { data: role } = await client
    .from("community_members")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "host")
    .limit(1);
  const canDecide = (role ?? []).length > 0;
  const capacity = event.input.capacity ? Number(event.input.capacity) : null;
  const held = groups.awaitingPayment.length + groups.paymentToCheck.length + groups.in.length;
  const full = capacity !== null && held >= capacity;
  const price = event.input.priceRupees ? rupees(Number(event.input.priceRupees) * 100) : null;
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

      <p className="text-[17px] font-semibold text-moon-muted">
        {held} of {capacity ?? "unlimited"} seats held
      </p>

      <Group id="requests" title="Requests" rows={groups.requests} empty="No requests yet.">
        {(r) => (
          <Person key={r.id} row={r} actions={canDecide ? <RequestActions requestId={r.id} name={r.name} status="requested" full={full} price={price} /> : null} />
        )}
      </Group>
      <Group id="awaiting" title="Approved: awaiting payment" rows={groups.awaitingPayment} empty="Nobody is waiting to pay.">
        {(r) => (
          <Person key={r.id} row={r} actions={canDecide ? <RequestActions requestId={r.id} name={r.name} status="approved_unpaid" full={full} price={price} /> : null} />
        )}
      </Group>
      <Group id="to-check" title="Payment to check" rows={groups.paymentToCheck} empty="No payments to check.">
        {(r) => (
          <Person key={r.id} row={r} actions={canDecide ? <RequestActions requestId={r.id} name={r.name} status="payment_submitted" full={full} price={price} /> : null} />
        )}
      </Group>
      <Group id="in" title="In" rows={groups.in} empty="Nobody yet.">
        {(r) => <Person key={r.id} row={r} />}
      </Group>
      <details className="flex flex-col gap-4">
        <summary className="focus-ring cursor-pointer rounded-[8px] text-[17px] font-semibold text-moon-muted">
          Declined or released ({groups.closed.length})
        </summary>
        <ul className="mt-4 flex flex-col gap-3">
          {groups.closed.map((r) => (
            <Person key={r.id} row={r} />
          ))}
        </ul>
      </details>
    </main>
  );
}
