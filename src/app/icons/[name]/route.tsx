import { ImageResponse } from "next/og";
import { colors } from "@/lib/design/tokens";

/** App icons, drawn at build time: a Sun stamp on Night. */
const ICONS: Record<string, { size: number; inset: number }> = {
  "icon-192.png": { size: 192, inset: 0.12 },
  "icon-512.png": { size: 512, inset: 0.12 },
  // Maskable: keep the stamp inside the 80% safe zone.
  "maskable-512.png": { size: 512, inset: 0.22 },
  "apple-touch-icon.png": { size: 180, inset: 0.14 },
};

export const dynamic = "force-static";

export function generateStaticParams() {
  return Object.keys(ICONS).map((name) => ({ name }));
}

export function GET(_request: Request, { params }: { params: { name: string } }) {
  const icon = ICONS[params.name];
  if (!icon) return new Response("Not found", { status: 404 });
  const { size, inset } = icon;
  const stamp = size * (1 - inset * 2);
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, background: colors.night, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            width: stamp,
            height: stamp,
            borderRadius: stamp,
            background: colors.sun,
            color: colors["ink-on-sun"],
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: stamp * 0.62,
            fontWeight: 800,
            transform: "rotate(-8deg)",
          }}
        >
          h
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
