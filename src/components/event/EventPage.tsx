import type { EventPageData, Guest, HostCard } from "@/lib/events/types";
import { rupees } from "@/lib/events/upi";
import { Avatar } from "@/components/profile/Avatar";
import { PayButtons } from "./PayButtons";
import { RequestForm } from "./RequestForm";
import { ProofForm } from "./ProofForm";
import { instagramUrl } from "@/lib/profile/social";
import { formatDay, formatTime } from "@/lib/events/time";
import { Poster } from "./Poster";

function line(text: string) {
  return <p className="text-[17px] font-semibold text-moon-muted">{text}</p>;
}

/** "Request to join" that goes somewhere else first, then back to this event. */
function requestLink(first: string, code: string) {
  return (
    <a href={`${first}?next=${encodeURIComponent(`/e/${code}`)}`} className="pill-button w-full bg-sun text-ink-on-sun">
      Request to join
    </a>
  );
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
              {g.weekends ? <p className="text-[15px] text-moon-muted">Weekends: {g.weekends}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "✓ Verified host": profiles.is_host, set only by huco. */
export function VerifiedBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-mint px-3 py-0.5 text-[14px] font-bold text-night"
      title="Verified by huco. We've met this host."
      aria-label="Verified host: verified by huco. We've met this host."
    >
      <span aria-hidden="true">✓</span> Verified host
    </span>
  );
}

/** The waiting page's host card: who the guest is asking. */
function MeetHost({ host }: { host: HostCard }) {
  return (
    <section aria-labelledby="meet-host" className="flex flex-col gap-4 rounded-[22px] bg-night-raised p-5">
      <h2 id="meet-host" className="display text-[36px] text-lilac">
        Meet your host
      </h2>
      <div className="flex min-w-0 items-center gap-4">
        <Avatar name={host.name} url={host.photoUrl} size={64} />
        <div className="flex min-w-0 flex-col items-start gap-1 [overflow-wrap:anywhere]">
          <p className="text-[19px] font-bold text-moon">{host.name}</p>
          <VerifiedBadge />
        </div>
      </div>
      {host.pitch ? <p className="text-[17px] text-moon [overflow-wrap:anywhere]">{host.pitch}</p> : null}
      <div className="flex flex-wrap gap-3">
        <a href={host.profileUrl} className="pill-button border-2 border-moon-muted text-[15px] text-moon">
          See {host.name}&apos;s profile
        </a>
        {host.instagram ? (
          <a
            href={instagramUrl(host.instagram)}
            target="_blank"
            rel="noopener noreferrer"
            className="pill-button border-2 border-moon-muted text-[15px] text-moon"
          >
            @{host.instagram}
          </a>
        ) : null}
      </div>
    </section>
  );
}

/** One join area per viewer state (sprint 05 contract, criteria 7–12). */
function Join({ event }: { event: EventPageData }) {
  const j = event.join;
  const host = event.host?.name.split(/\s+/)[0] ?? event.hostedBy ?? "the host";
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
      return (
        <div className="flex flex-col gap-6">
          <p role="status" className="text-[20px] font-bold text-moon">
            Waiting for {host} to approve
          </p>
          {event.host ? <MeetHost host={event.host} /> : null}
        </div>
      );
    case "approved":
      return (
        <section aria-labelledby="pay-heading" className="flex flex-col gap-5 rounded-[22px] bg-night-raised p-5">
          <p className="text-[17px] font-bold text-mint">You&apos;re approved!</p>
          <h2 id="pay-heading" className="display text-[64px] text-sun">
            Pay {rupees(j.pay.pricePaise)}
          </h2>
          <p className="text-[17px] text-moon">
            to lock your seat. Pay within 24 hours or {host} may release your seat.
          </p>
          {/* No touch screen (a laptop has no UPI app): the QR leads. Phones, even held sideways, get the app buttons. */}
          <div className="flex flex-col gap-2 [@media(pointer:coarse)]:hidden">
            <div
              className="w-[180px] overflow-hidden rounded-[14px]"
              role="img"
              aria-label={`QR code to pay ${rupees(j.pay.pricePaise)} by UPI`}
              dangerouslySetInnerHTML={{ __html: j.pay.qrSvg }}
            />
            <p className="text-[15px] font-semibold text-moon-muted">Scan with your phone&apos;s UPI app.</p>
          </div>
          <PayButtons link={j.pay.link} upiId={j.pay.upiId} price={rupees(j.pay.pricePaise)} />
          <ProofForm eventId={event.id} requestId={j.pay.requestId} />
        </section>
      );
    case "payment-submitted":
      return (
        <div className="flex flex-col gap-5">
          <p role="status" className="text-[20px] font-bold text-moon">
            Payment sent. {host} will confirm shortly.
          </p>
          <details className="rounded-[22px] bg-night-raised p-5">
            <summary className="focus-ring cursor-pointer rounded-[8px] text-[17px] font-semibold text-moon">Fix your reference or screenshot</summary>
            <div className="mt-5">
              <ProofForm eventId={event.id} requestId={j.requestId} correcting />
            </div>
          </details>
        </div>
      );
    case "declined":
      return line(`${host} couldn't fit you in this time.`);
    case "released":
      return line(`${host} released your seat. Reply to the email we sent if you think it's a mistake.`);
    case "past":
      return line("This event has happened.");
    case "full":
      return line("All spots are taken.");
    case "signed-out":
      return requestLink("/sign-in", event.code);
    case "request":
      // Birthday and interests first (sprint 07), then back here.
      if (j.needsDetails) return requestLink("/details", event.code);
      return <RequestForm eventId={event.id} paid={j.paid} question={j.question} needsSocial={j.needsSocial} />;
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
        {event.host ? (
          <p className="flex flex-wrap items-center gap-2 text-moon-muted">
            <span>
              Hosted by{" "}
              <a href={event.host.profileUrl} className="focus-ring rounded-[4px] font-semibold text-moon underline underline-offset-4">
                {event.hostedBy ?? event.host.name}
              </a>
            </span>
            <VerifiedBadge />
          </p>
        ) : event.hostedBy ? (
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
