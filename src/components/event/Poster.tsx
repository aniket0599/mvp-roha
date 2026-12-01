import type { PosterColor } from "@/lib/events/types";
import { formatShortDate, formatTime } from "@/lib/events/time";

/** Poster colours and the text colour that reads on each (all ≥ 4.5:1). */
const COLORS: Record<PosterColor, { bg: string; ink: string; dateSticker: string; priceSticker: string }> = {
  lilac: { bg: "bg-lilac", ink: "text-deep-lilac", dateSticker: "bg-sun text-ink-on-sun", priceSticker: "bg-night text-moon" },
  mint: { bg: "bg-mint", ink: "text-deep-lilac", dateSticker: "bg-sun text-ink-on-sun", priceSticker: "bg-night text-moon" },
  sun: { bg: "bg-sun", ink: "text-ink-on-sun", dateSticker: "bg-night text-moon", priceSticker: "bg-mint text-night" },
};

export function priceLabel(pricePaise: number): string {
  return pricePaise > 0 ? `₹${(pricePaise / 100).toLocaleString("en-IN")}` : "Free";
}

/** Title size steps so a 60-character title still fits a phone-wide poster. */
function titleSize(title: string, size: "full" | "card"): string {
  const n = [...title].length;
  if (size === "card") return n <= 14 ? "text-[56px]" : n <= 28 ? "text-[44px]" : "text-[34px]";
  return n <= 12 ? "text-[88px]" : n <= 24 ? "text-[68px]" : n <= 40 ? "text-[54px]" : "text-[44px]";
}

/**
 * An event as a poster: cover photo (with a soft scrim) or a poster colour, the title huge
 * in condensed type, and stickers for the date and price.
 */
export function Poster({
  title,
  startsAt,
  pricePaise,
  posterColor,
  coverUrl,
  size = "full",
}: {
  title: string;
  startsAt: string | null;
  pricePaise: number;
  posterColor: PosterColor;
  coverUrl: string | null;
  size?: "full" | "card";
}) {
  const color = COLORS[posterColor];
  // The full poster's title is the page heading; in lists each poster is a sub-heading.
  const Heading = size === "full" ? "h1" : "h2";
  const ink = coverUrl ? "text-moon" : color.ink;
  const dateSticker = coverUrl ? "bg-sun text-ink-on-sun" : color.dateSticker;
  const priceSticker = coverUrl ? "bg-mint text-night" : color.priceSticker;
  return (
    <div
      className={`relative isolate flex aspect-[4/5] w-full flex-col justify-end overflow-hidden rounded-poster ${coverUrl ? "bg-night-raised" : color.bg}`}
    >
      {coverUrl ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- public Storage URL */}
          <img src={coverUrl} alt={title} className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-3/4 bg-gradient-to-t from-night via-night/70 to-transparent" />
        </>
      ) : null}

      {startsAt ? (
        <p
          className={`absolute right-4 top-4 flex h-[92px] w-[92px] rotate-[10deg] [will-change:transform] flex-col items-center justify-center rounded-full text-center ${dateSticker}`}
        >
          <span className="display text-[30px]">{formatShortDate(startsAt)}</span>
          <span className="text-[15px] font-bold">{formatTime(startsAt)}</span>
        </p>
      ) : null}
      <p className={`absolute left-4 top-6 -rotate-[8deg] [will-change:transform] rounded-full px-4 py-1.5 text-[17px] font-bold ${priceSticker}`}>
        {priceLabel(pricePaise)}
      </p>

      <Heading className={`display px-5 pb-6 ${titleSize(title, size)} ${ink} hyphens-auto break-words`}>{title}</Heading>
    </div>
  );
}
