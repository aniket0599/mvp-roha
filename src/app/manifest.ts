import type { MetadataRoute } from "next";
import { colors } from "@/lib/design/tokens";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "huco",
    short_name: "huco",
    description: "Small events, the same faces, real friends.",
    start_url: "/events",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: colors.night,
    theme_color: colors.night,
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
