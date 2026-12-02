export type PosterColor = "lilac" | "mint" | "sun";

export interface Guest {
  userId: string;
  name: string;
  hook: string | null;
  /** A stable URL (the avatar route), so the page's markup is the same for every viewer. */
  photoUrl: string | null;
}

/** The join area, one state per viewer; the first matching state wins (sprint 03 contract). */
export type JoinState =
  | { kind: "host"; manageUrl: string }
  | { kind: "cohost" }
  | { kind: "in"; guests: Guest[] }
  | { kind: "requested" }
  | { kind: "declined" }
  | { kind: "past" }
  | { kind: "full" }
  | { kind: "signed-out" }
  | { kind: "pay"; upiId: string; pricePaise: number; link: string; qrSvg: string; question: string | null }
  | { kind: "free"; question: string | null };

/** Everything the guest page shows. Venue name and address only when the viewer may read them. */
export interface EventPageData {
  id: string;
  code: string;
  status: "draft" | "published" | "cancelled";
  title: string;
  startsAt: string | null;
  area: string | null;
  hostedBy: string | null;
  description: string | null;
  whatToExpect: string | null;
  whoFor: string | null;
  pricePaise: number;
  posterColor: PosterColor;
  coverUrl: string | null;
  photoUrls: string[];
  venue: { name: string | null; address: string | null } | null;
  join: JoinState;
}

export const EVENT_LIMITS = {
  title: 60,
  area: 40,
  venueName: 80,
  address: 300,
  hostedBy: 40,
  description: 1000,
  whatToExpect: 500,
  whoFor: 200,
  customQuestion: 140,
  maxPhotos: 6,
  maxPriceRupees: 10000,
  minCapacity: 2,
  maxCapacity: 200,
} as const;

export const UPI_PATTERN = /^[A-Za-z0-9._-]{2,}@[A-Za-z][A-Za-z0-9]{1,63}$/;
export const CODE_PATTERN = /^[a-hjkmnp-z2-9]{8}$/;
