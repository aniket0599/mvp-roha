export type PosterColor = "lilac" | "mint" | "sun";

export interface Guest {
  userId: string;
  name: string;
  /** The one-line pitch. */
  hook: string | null;
  weekends: string | null;
  /** A stable URL (the avatar route), so the page's markup is the same for every viewer. */
  photoUrl: string | null;
}

/** The event's host, from the public host_profiles view (Verified = is_host). */
export interface HostCard {
  userId: string;
  name: string;
  pitch: string | null;
  instagram: string | null;
  photoUrl: string | null;
  profileUrl: string;
}

/** The UPI details, shown only once the host has approved this guest (sprint 05, A1). */
export interface PayDetails {
  requestId: string;
  upiId: string;
  pricePaise: number;
  link: string;
  qrSvg: string;
}

/**
 * The join area, one state per viewer; the first matching state wins (sprint 05 contract).
 * requested → approved (paid) → payment_submitted → in; or declined / released.
 */
export type JoinState =
  | { kind: "host"; manageUrl: string }
  | { kind: "cohost" }
  | { kind: "in"; guests: Guest[] }
  | { kind: "requested" }
  | { kind: "approved"; pay: PayDetails }
  | { kind: "payment-submitted"; requestId: string }
  | { kind: "declined" }
  | { kind: "released" }
  | { kind: "past" }
  | { kind: "full" }
  | { kind: "signed-out" }
  | { kind: "request"; paid: boolean; question: string | null; needsSocial: boolean; needsDetails?: boolean };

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
  host: HostCard | null;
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
