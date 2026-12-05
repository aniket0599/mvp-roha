import type { EventPageData, Guest } from "@/lib/events/types";
import { rupees } from "@/lib/events/upi";
import { Avatar } from "@/components/profile/Avatar";
import { PayButtons } from "./PayButtons";
import { RequestForm } from "./RequestForm";
import { formatDay, formatTime } from "@/lib/events/time";
import { Poster } from "./Poster";

function line(text: string) {
  return <p className="text-[17px] font-semibold text-moon-muted">{text}</p>;
}

/** Who's going: faces first. Photos come through the stable avatar route. */
function WhosGoing({ guests }: { guests: Guest[] }) {
  if (guests.length <= 1) return line("You're the first one in.");
  return (
    <section aria-labelledby="whos-going" className="flex flex-col gap-4">
      <h2 id="whos-going" className="display text-[36px] text-mint">
        Who&apos;s going
      </h2>
      <ul className="flex flex-col gap-3">
        {guests.map((g) => (
          <li key={g.userId} className="flex min-w-0 items-center gap-4">
            <Avatar name={g.name} url={g.photoUrl} size={56} />
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="text-[17px] font-semibold text-moon">{g.name}</p>
              {g.hook ? <p className="text-[15px] text-moon-muted">{g.hook}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One join area per viewer state (sprint 03 contract table). */
function Join({ event }: { event: EventPageData }) {
  const j = event.join;
  const host = event.hostedBy ?? "the host";
  switch (j.kind) {
    case "host":
      return (
        <a href={j.manageUrl} className="pill-button self-start border-2 border-moon-muted text-moon">
          Manage event
        </a>
      );
    case "in":
      return (
        <div className="flex flex-col gap-6">
          {/* A sticker, not a button: nothing to tap here. */}
          <p className="-rotate-3 self-start rounded-full bg-mint px-4 py-1.5 text-[17px] font-bold text-night">You&apos;re in</p>
          <WhosGoing guests={j.guests} />
        </div>
      );
    case "cohost":
      return line("You co-host this event.");
    case "requested":
      return line(`Request sent. Waiting for ${host}.`);
    case "declined":
      return line(`${host} couldn't fit you in this time.`);
    case "past":
      return line("This event has happened.");
    case "full":
      return line("All spots are taken.");
    case "signed-out":
      return (
        <a href={`/sign-in?next=${encodeURIComponent(`/e/${event.code}`)}`} className="pill-button w-full bg-sun text-ink-on-sun">
          Request to join
        </a>
      );
    case "free":
      return <RequestForm eventId={event.id} paid={false} question={j.question} />;
    case "pay":
      return (
        <section aria-labelledby="pay-heading" className="flex flex-col gap-5 rounded-[22px] bg-night-raised p-5">
          <h2 id="pay-heading" className="display text-[64px] text-sun">
            {rupees(j.pricePaise)}
          </h2>
          <p className="text-[17px] text-moon">Pay {host} by UPI, then send your request with the reference.</p>
          {/* No touch screen (a laptop has no UPI app): the QR leads. Phones, even held sideways, get the app buttons. */}
          <div className="flex flex-col gap-2 [@media(pointer:coarse)]:hidden">
            <div
              className="w-[180px] overflow-hidden rounded-[14px]"
              role="img"
              aria-label={`QR code to pay ${rupees(j.pricePaise)} by UPI`}
              dangerouslySetInnerHTML={{ __html: j.qrSvg }}
            />
            <p className="text-[15px] font-semibold text-moon-muted">Scan with your phone&apos;s UPI app.</p>
          </div>
          <PayButtons link={j.link} upiId={j.upiId} price={rupees(j.pricePaise)} />
          <RequestForm eventId={event.id} paid question={j.question} />
        </section>
      );
  }
}

/**
 * The guest event page. The host's preview renders this same component with the same
 * loader, so what the host checks is exactly what guests get.
 */
export function EventPage({ event }: { event: EventPageData }) {
  const when = event.startsAt ? `${formatDay(event.startsAt)}, ${formatTime(event.startsAt)}` : null;
  return (
    <article data-testid="event-page" className="mx-auto flex w-full max-w-[520px] flex-col gap-8">
      <Poster
        title={event.title}
        startsAt={event.startsAt}
        pricePaise={event.pricePaise}
        posterColor={event.posterColor}
        coverUrl={event.coverUrl}
      />

      <div className="flex min-w-0 flex-col gap-2 text-[17px] [overflow-wrap:anywhere]">
        {event.hostedBy ? (
          <p className="text-moon-muted">
            Hosted by <span className="font-semibold text-moon">{event.hostedBy}</span>
          </p>
        ) : null}
        {when ? <p className="font-semibold text-moon">{when}</p> : null}
        {event.area ? <p className="text-moon">{event.area}</p> : null}
        {event.venue && (event.venue.name || event.venue.address) ? (
          <div data-testid="venue" className="mt-2 rounded-[22px] bg-night-raised p-4">
            {event.venue.name ? <p className="font-semibold text-moon">{event.venue.name}</p> : null}
            {event.venue.address ? <p className="mt-1 whitespace-pre-line text-moon-muted">{event.venue.address}</p> : null}
          </div>
        ) : null}
      </div>

      <Join event={event} />

      {event.description ? (
        <p className="whitespace-pre-line break-words text-[17px] leading-relaxed text-moon">{event.description}</p>
      ) : null}
      {event.whatToExpect ? (
        <section className="flex flex-col gap-2">
          <h2 className="display text-[36px] text-mint">What to expect</h2>
          <p className="whitespace-pre-line break-words text-[17px] leading-relaxed text-moon">{event.whatToExpect}</p>
        </section>
      ) : null}
      {event.whoFor ? (
        <section className="flex flex-col gap-2">
          <h2 className="display text-[36px] text-mint">Who it&apos;s for</h2>
          <p className="whitespace-pre-line break-words text-[17px] leading-relaxed text-moon">{event.whoFor}</p>
        </section>
      ) : null}

      {event.photoUrls.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3" aria-label="Photos">
          {event.photoUrls.map((url, i) => (
            <li key={url}>
              {/* eslint-disable-next-line @next/next/no-img-element -- public Storage URL */}
              <img
                src={url}
                alt={`${event.title}, photo ${i + 1}`}
                className="aspect-square w-full rounded-[22px] object-cover"
                loading="lazy"
              />
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
