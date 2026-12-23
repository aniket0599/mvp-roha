/** huco "Invite" tokens (docs/design-direction.md). Tailwind and the manifest read these. */
export const colors = {
  night: "#160F2B",
  "night-raised": "#2A2147",
  moon: "#F6F1FF",
  "moon-muted": "#CFC4F2",
  lilac: "#C9B6FA",
  mint: "#B9F2C6",
  sun: "#FBE47A",
  "ink-on-sun": "#2B2200",
  "deep-lilac": "#3B2A86",
  // Edges of fields and unselected chips on Night: 3.6:1, so controls are visible.
  edge: "#7467A8",
} as const;

export type ColorToken = keyof typeof colors;
