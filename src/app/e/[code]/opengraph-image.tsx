import { ImageResponse } from "next/og";
import { createSessionClient } from "@/lib/supabase/server";
import { loadEventPage } from "@/lib/events/load";
import { formatShortDate, formatTime } from "@/lib/events/time";
import { priceLabel } from "@/components/event/Poster";
import { colors } from "@/lib/design/tokens";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "huco event";

const BG = { lilac: colors.lilac, mint: colors.mint, sun: colors.sun } as const;
const INK = { lilac: colors["deep-lilac"], mint: colors["deep-lilac"], sun: colors["ink-on-sun"] } as const;

/** The link-preview image, drawn like the poster. Public fields only: no venue, no address. */
export default async function OpenGraphImage({ params }: { params: { code: string } }) {
  const event = await loadEventPage(createSessionClient(), { code: params.code }, "preview-guest");
  if (!event || event.status !== "published") return new Response("Not found", { status: 404 });

  // Figtree's latin-ext file carries the rupee sign; the latin one doesn't.
  const [display, text, textExt] = await Promise.all([
    fetch(new URL("./fonts/bricolage-grotesque-latin-800-normal.woff", import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL("./fonts/figtree-latin-700-normal.woff", import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL("./fonts/figtree-latin-ext-700-normal.woff", import.meta.url)).then((r) => r.arrayBuffer()),
  ]);

  const cover = event.coverUrl;
  const ink = cover ? colors.moon : INK[event.posterColor];
  const titleSize = [...event.title].length <= 20 ? 112 : [...event.title].length <= 40 ? 84 : 64;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: BG[event.posterColor], fontFamily: "Figtree" }}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendered by satori
          <img src={cover} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }} />
        ) : null}
        {cover ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 1200,
              height: 630,
              backgroundImage: "linear-gradient(to top, rgba(22,15,43,0.95) 0%, rgba(22,15,43,0.6) 45%, rgba(22,15,43,0) 80%)",
            }}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            top: 48,
            left: 56,
            display: "flex",
            padding: "10px 28px",
            borderRadius: 999,
            fontSize: 40,
            fontFamily: "FigtreeExt",
            background: cover || event.posterColor === "sun" ? colors.mint : colors.night,
            color: cover || event.posterColor === "sun" ? colors.night : colors.moon,
            transform: "rotate(-8deg)",
          }}
        >
          {priceLabel(event.pricePaise)}
        </div>
        {event.startsAt ? (
          <div
            style={{
              position: "absolute",
              top: 36,
              right: 56,
              width: 190,
              height: 190,
              borderRadius: 999,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: !cover && event.posterColor === "sun" ? colors.night : colors.sun,
              color: !cover && event.posterColor === "sun" ? colors.moon : colors["ink-on-sun"],
              transform: "rotate(10deg)",
            }}
          >
            <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: 56 }}>{formatShortDate(event.startsAt)}</div>
            <div style={{ display: "flex", fontSize: 30 }}>{formatTime(event.startsAt)}</div>
          </div>
        ) : null}
        <div style={{ position: "absolute", left: 56, right: 56, bottom: 48, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: titleSize, lineHeight: 0.9, color: ink }}>{event.title}</div>
          {event.area ? <div style={{ display: "flex", marginTop: 20, fontSize: 36, color: ink }}>{event.area}</div> : null}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Bricolage", data: display, weight: 800, style: "normal" },
        { name: "Figtree", data: text, weight: 700, style: "normal" },
        { name: "FigtreeExt", data: textExt, weight: 700, style: "normal" },
      ],
    },
  );
}
