import type { Config } from "tailwindcss";
import { colors } from "./src/lib/design/tokens";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors,
      fontFamily: {
        display: ["var(--font-bricolage)", "system-ui", "sans-serif"],
        sans: ["var(--font-figtree)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        poster: "28px",
      },
      spacing: {
        // Floating nav: 64px pill + 16px gap above the safe area.
        nav: "calc(96px + env(safe-area-inset-bottom))",
      },
    },
  },
  plugins: [],
};

export default config;
