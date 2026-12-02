import { EVENT_LIMITS as L, UPI_PATTERN, type PosterColor } from "./types";
import { fromIndiaInputs } from "./time";

/** What the host form sends. Text as typed; the server trims. */
export interface EventInput {
  id: string | null;
  title: string;
  date: string;
  time: string;
  area: string;
  venueName: string;
  address: string;
  hostedBy: string;
  description: string;
  whatToExpect: string;
  whoFor: string;
  priceRupees: string;
  upiId: string;
  capacity: string;
  approval: boolean;
  customQuestion: string;
  posterColor: PosterColor;
  coverPath: string | null;
  photoPaths: string[];
}

export type EventField =
  | "title"
  | "when"
  | "area"
  | "venueName"
  | "address"
  | "hostedBy"
  | "description"
  | "whatToExpect"
  | "whoFor"
  | "price"
  | "upiId"
  | "capacity"
  | "customQuestion"
  | "photos"
  | "form";

export type EventErrors = Partial<Record<EventField, string>>;

export interface CleanEvent {
  title: string;
  startsAt: string | null;
  area: string | null;
  venueName: string | null;
  address: string | null;
  hostedBy: string | null;
  description: string | null;
  whatToExpect: string | null;
  whoFor: string | null;
  pricePaise: number;
  upiId: string | null;
  capacity: number | null;
  approval: "host" | "auto";
  customQuestion: string | null;
  posterColor: PosterColor;
}

const len = (s: string) => [...s].length;
const opt = (s: string) => (s.trim() === "" ? null : s.trim());

/**
 * Checks the form. A draft needs only a title (everything typed must still be valid);
 * publishing needs every required field. The database enforces the same rules.
 */
export function validateEvent(input: EventInput, intent: "draft" | "publish", now = new Date()): { clean: CleanEvent; errors: EventErrors } {
  const errors: EventErrors = {};
  const title = input.title.trim();
  if (!title) errors.title = "Add a title.";
  else if (len(title) > L.title) errors.title = `Keep the title to ${L.title} characters.`;

  let startsAt: string | null = null;
  if (input.date || input.time) {
    startsAt = fromIndiaInputs(input.date, input.time);
    if (!startsAt) errors.when = "Add both a date and a start time.";
    else if (new Date(startsAt) <= now) errors.when = "Pick a time in the future.";
  }

  const text = (field: EventField, value: string, max: number, label: string) => {
    const v = opt(value);
    if (v && len(v) > max) errors[field] = `Keep ${label} to ${max} characters.`;
    return v;
  };
  const area = text("area", input.area, L.area, "the area");
  const venueName = text("venueName", input.venueName, L.venueName, "the venue name");
  const address = text("address", input.address, L.address, "the address");
  const hostedBy = text("hostedBy", input.hostedBy, L.hostedBy, "the name");
  const description = text("description", input.description, L.description, "the description");
  const whatToExpect = text("whatToExpect", input.whatToExpect, L.whatToExpect, "this");
  const whoFor = text("whoFor", input.whoFor, L.whoFor, "this");
  const customQuestion = text("customQuestion", input.customQuestion, L.customQuestion, "the question");

  let pricePaise = 0;
  const priceText = input.priceRupees.trim();
  if (priceText !== "") {
    if (!/^\d+$/.test(priceText)) errors.price = "Use whole rupees, like 800.";
    else if (Number(priceText) > L.maxPriceRupees) errors.price = `The most is ₹${L.maxPriceRupees.toLocaleString("en-IN")}.`;
    else pricePaise = Number(priceText) * 100;
  }

  const upiId = opt(input.upiId);
  if (upiId && !UPI_PATTERN.test(upiId)) errors.upiId = "Use your UPI ID, like name@okaxis.";

  let capacity: number | null = null;
  if (input.capacity.trim() !== "") {
    const c = Number(input.capacity.trim());
    if (!Number.isInteger(c) || c < L.minCapacity || c > L.maxCapacity) {
      errors.capacity = `Between ${L.minCapacity} and ${L.maxCapacity} people.`;
    } else capacity = c;
  }

  if (input.photoPaths.length > L.maxPhotos) errors.photos = `Up to ${L.maxPhotos} photos.`;

  if (intent === "publish") {
    if (!startsAt && !errors.when) errors.when = "Add the date and start time.";
    if (!area && !errors.area) errors.area = "Add the area, like Sector 29.";
    if (!venueName && !errors.venueName) errors.venueName = "Add the venue name.";
    if (!address && !errors.address) errors.address = "Add the address.";
    if (!hostedBy && !errors.hostedBy) errors.hostedBy = "Add who's hosting.";
    if (capacity === null && !errors.capacity) errors.capacity = "Add how many people can come.";
    if (pricePaise > 0 && !upiId && !errors.upiId) errors.upiId = "Add the UPI ID guests pay.";
  }

  return {
    clean: {
      title,
      startsAt,
      area,
      venueName,
      address,
      hostedBy,
      description,
      whatToExpect,
      whoFor,
      pricePaise,
      upiId,
      capacity,
      // Paid events always need the host's approval (founder decision, 2 Dec).
      approval: pricePaise > 0 || input.approval ? "host" : "auto",
      customQuestion,
      posterColor: input.posterColor,
    },
    errors,
  };
}

/** The first field with an error, in form order, for moving focus. */
export const FIELD_ORDER: EventField[] = [
  "photos",
  "title",
  "when",
  "area",
  "venueName",
  "address",
  "hostedBy",
  "description",
  "whatToExpect",
  "whoFor",
  "price",
  "upiId",
  "capacity",
  "customQuestion",
  "form",
];
