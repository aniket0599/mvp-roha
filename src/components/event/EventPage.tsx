import type { EventPageData } from "@/lib/events/types";
import { formatDay, formatTime } from "@/lib/events/time";
import { Poster } from "./Poster";

/** One join area per state; joining itself arrives in sprint 03. */
function Join({ event }: { event: EventPageData }) {
  if (event.join === "in") {
    return <p className="pill-button self-start bg-mint text-night">You&apos;re in</p>;
  }
  if (event.join === "signed-out") {
    return (
      <a href={`/sign-in?next=${encodeURIComponent(`/e/${event.code}`)}`} className="pill-button w-full bg-sun text-ink-on-sun">
        Request to join
      </a>
    );
  }
  return <p className="text-[17px] font-semibold text-moon-muted">Joining opens soon.</p>;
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
