"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveEvent } from "@/lib/events/actions";
import { EVENT_LIMITS as L, type PosterColor } from "@/lib/events/types";
import { FIELD_ORDER, type EventErrors, type EventField, type EventInput } from "@/lib/events/validate";
import { PhotoError, preparePhoto } from "@/lib/profile/photo";
import { PHOTO_ACCEPT } from "@/lib/profile/rules";
import { createBrowserSupabase } from "@/lib/supabase/browser";

const SWATCHES: { value: PosterColor; label: string; className: string }[] = [
  { value: "lilac", label: "Lilac", className: "bg-lilac" },
  { value: "mint", label: "Mint", className: "bg-mint" },
  { value: "sun", label: "Sun", className: "bg-sun" },
];

const fieldClass =
  "focus-ring w-full rounded-[22px] border-2 border-moon-muted bg-transparent px-5 py-3 text-[17px] text-moon placeholder:text-moon-muted aria-[invalid=true]:border-sun disabled:opacity-60";
const labelClass = "text-[15px] font-semibold text-moon-muted";

type Props = {
  initial: EventInput;
  status: "draft" | "published" | "cancelled";
  priceLocked: { locked: boolean; reason: string | null };
  photoBase: string;
  initialUrls: { cover: string | null; photos: string[] };
};

/** Turns a storage path into its public URL for previews in the form. */
const urlFor = (base: string, path: string) => `${base}/${path}`;

export function EventForm({ initial, status, priceLocked, photoBase, initialUrls }: Props) {
  const router = useRouter();
  const [v, setV] = useState<EventInput>(initial);
  const [errors, setErrors] = useState<EventErrors>({});
  const [pending, setPending] = useState<null | "draft" | "publish">(null);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const previews = useRef(new Map<string, string>([
    ...(initial.coverPath && initialUrls.cover ? [[initial.coverPath, initialUrls.cover] as [string, string]] : []),
    ...initial.photoPaths.map((p, i) => [p, initialUrls.photos[i]] as [string, string]),
  ]));

  const set = <K extends keyof EventInput>(key: K, value: EventInput[K]) => {
    setV((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  // After a failed save, focus the first field with an error.
  const [focusTick, setFocusTick] = useState(0);
  useEffect(() => {
    const first = FIELD_ORDER.find((f) => errors[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
  }, [focusTick, errors]);

  async function run(intent: "draft" | "publish", input: EventInput = v) {
    setPending(intent);
    setErrors({});
    try {
      const result = await saveEvent(input, intent);
      if (!result.ok) {
        setErrors(result.errors);
        setFocusTick((t) => t + 1);
        return null;
      }
      setV((prev) => ({ ...prev, id: result.id }));
      setSaved(true);
      if (intent === "publish" || result.status === "published") {
        router.replace(`/host/events/${result.id}`);
      } else if (!initial.id) {
        router.replace(`/host/events/${result.id}/edit`);
      }
      return result;
    } catch {
      setErrors({ form: "That didn't save. Check your connection and try again." });
      setFocusTick((t) => t + 1);
      return null;
    } finally {
      setPending(null);
    }
  }

  /** Photos need the event's folder, so a new event is saved as a draft first. */
  async function ensureId(): Promise<string | null> {
    if (v.id) return v.id;
    if (!v.title.trim()) {
      setErrors({ photos: "Add a title first, then photos." });
      setFocusTick((t) => t + 1);
      return null;
    }
    const result = await saveEvent(v, "draft");
    if (!result.ok) {
      setErrors(result.errors);
      setFocusTick((t) => t + 1);
      return null;
    }
    setV((prev) => ({ ...prev, id: result.id }));
    window.history.replaceState(null, "", `/host/events/${result.id}/edit`);
    return result.id;
  }

  async function upload(file: File | undefined, slot: "cover" | "photo") {
    if (!file) return;
    if (slot === "photo" && v.photoPaths.length >= L.maxPhotos) {
      setErrors({ photos: `Up to ${L.maxPhotos} photos.` });
      return;
    }
    setErrors({});
    // Check the title before the picker is disabled, so focus can move to the error.
    if (!v.id && !v.title.trim()) {
      setErrors({ title: "Add a title first, then photos." });
      setFocusTick((t) => t + 1);
      return;
    }
    setUploading(true);
    try {
      const id = await ensureId();
      if (!id) return;
      const blob = await preparePhoto(file, { maxSide: 2000, maxInputBytes: 25 * 1024 * 1024 });
      const path = `${id}/${crypto.randomUUID()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
      const { error } = await createBrowserSupabase()
        .storage.from("event-photos")
        .upload(path, blob, { contentType: blob.type, upsert: false });
      if (error) throw new PhotoError("That photo didn't upload. Check your connection and try again.");
      previews.current.set(path, URL.createObjectURL(blob));
      if (slot === "cover") set("coverPath", path);
      else setV((prev) => ({ ...prev, photoPaths: [...prev.photoPaths, path] }));
    } catch (e) {
      setErrors({ photos: e instanceof PhotoError ? e.message : "That photo didn't upload. Check your connection and try again." });
    } finally {
      setUploading(false);
    }
  }

  const err = (field: EventField) =>
    errors[field] ? (
      <p id={`${field}-error`} className="text-[15px] font-semibold text-sun">
        {errors[field]}
      </p>
    ) : null;
  const a11y = (field: EventField) => ({
    "data-field": field,
    "aria-invalid": errors[field] ? (true as const) : undefined,
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });

  const busy = pending !== null || uploading;
  const paid = /^\d+$/.test(v.priceRupees.trim()) && Number(v.priceRupees.trim()) > 0;
  const isPublished = status === "published";
  const coverUrl = v.coverPath ? previews.current.get(v.coverPath) ?? urlFor(photoBase, v.coverPath) : null;

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void run(isPublished ? "publish" : "draft");
      }}
      className="flex flex-col gap-8"
    >
      {/* Announces errors and saves to screen readers. */}
      <p className="sr-only" role="status" aria-live="polite">
        {Object.values(errors).filter(Boolean).join(" ") || (saved ? "Saved." : "")}
      </p>

      <fieldset className="flex flex-col gap-3">
        <legend className={`${labelClass} mb-3`}>Cover</legend>
        <div className="flex flex-wrap items-center gap-4">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview or public URL
            <img src={coverUrl} alt="Cover" className="h-[120px] w-[96px] rounded-[18px] object-cover" />
          ) : (
            <div aria-hidden="true" className={`h-[120px] w-[96px] rounded-[18px] ${SWATCHES.find((s) => s.value === v.posterColor)?.className}`} />
          )}
          <div className="flex flex-col items-start gap-2">
            <label className="pill-button cursor-pointer border-2 border-moon-muted text-moon focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-sun">
              {uploading ? "Uploading…" : coverUrl ? "Change cover" : "Add a cover photo"}
              <input
                type="file"
                accept={PHOTO_ACCEPT}
                className="sr-only"
                disabled={busy}
                data-field="photos"
                aria-describedby={errors.photos ? "photos-error" : undefined}
                onChange={(e) => {
                  void upload(e.target.files?.[0], "cover");
                  e.target.value = "";
                }}
              />
            </label>
            {v.coverPath ? (
              <button type="button" onClick={() => set("coverPath", null)} className="focus-ring min-h-[44px] rounded-full px-3 text-[15px] font-semibold text-moon-muted underline underline-offset-4">
                Remove cover
              </button>
            ) : null}
          </div>
        </div>
        {!v.coverPath ? (
          <div role="radiogroup" aria-label="Poster colour" className="flex gap-3">
            {SWATCHES.map((s) => (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={v.posterColor === s.value}
                aria-label={s.label}
                onClick={() => set("posterColor", s.value)}
                className={`focus-ring h-11 w-11 rounded-full ${s.className} ${v.posterColor === s.value ? "ring-[3px] ring-moon ring-offset-2 ring-offset-night" : ""}`}
              />
            ))}
          </div>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="title" className={labelClass}>Title</label>
        <input id="title" type="text" maxLength={L.title} value={v.title} onChange={(e) => set("title", e.target.value)} className={`${fieldClass} min-h-[52px]`} {...a11y("title")} />
        {err("title")}
      </div>

      <div className="flex flex-col gap-2">
        <span className={labelClass}>Date and start time (India time)</span>
        <div className="flex gap-3">
          <input aria-label="Date" type="date" value={v.date} onChange={(e) => set("date", e.target.value)} className={`${fieldClass} min-h-[52px] min-w-0 flex-1`} {...a11y("when")} />
          <input aria-label="Start time" type="time" value={v.time} onChange={(e) => set("time", e.target.value)} className={`${fieldClass} min-h-[52px] max-w-[130px] shrink-0`} />
        </div>
        {err("when")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="area" className={labelClass}>Area (everyone sees this)</label>
        <input id="area" type="text" maxLength={L.area} placeholder="For example, Sector 29" value={v.area} onChange={(e) => set("area", e.target.value)} className={`${fieldClass} min-h-[52px]`} {...a11y("area")} />
        {err("area")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="venueName" className={labelClass}>Venue name (only people who are in)</label>
        <input id="venueName" type="text" maxLength={L.venueName} value={v.venueName} onChange={(e) => set("venueName", e.target.value)} className={`${fieldClass} min-h-[52px]`} {...a11y("venueName")} />
        {err("venueName")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="address" className={labelClass}>Address (only people who are in)</label>
        <textarea id="address" rows={2} maxLength={L.address} value={v.address} onChange={(e) => set("address", e.target.value)} className={`${fieldClass} resize-none`} {...a11y("address")} />
        {err("address")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="hostedBy" className={labelClass}>Hosted by</label>
        <input id="hostedBy" type="text" maxLength={L.hostedBy} value={v.hostedBy} onChange={(e) => set("hostedBy", e.target.value)} className={`${fieldClass} min-h-[52px]`} {...a11y("hostedBy")} />
        {err("hostedBy")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="description" className={labelClass}>Description</label>
        <textarea id="description" rows={5} maxLength={L.description} value={v.description} onChange={(e) => set("description", e.target.value)} className={`${fieldClass} resize-y`} {...a11y("description")} />
        {err("description")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="whatToExpect" className={labelClass}>What to expect</label>
        <textarea id="whatToExpect" rows={3} maxLength={L.whatToExpect} value={v.whatToExpect} onChange={(e) => set("whatToExpect", e.target.value)} className={`${fieldClass} resize-y`} {...a11y("whatToExpect")} />
        {err("whatToExpect")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="whoFor" className={labelClass}>Who it&apos;s for</label>
        <textarea id="whoFor" rows={2} maxLength={L.whoFor} value={v.whoFor} onChange={(e) => set("whoFor", e.target.value)} className={`${fieldClass} resize-y`} {...a11y("whoFor")} />
        {err("whoFor")}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className={`${labelClass} mb-3`}>More photos (up to {L.maxPhotos})</legend>
        {v.photoPaths.length > 0 ? (
          <ul className="grid grid-cols-3 gap-3">
            {v.photoPaths.map((p, i) => (
              <li key={p} className="flex flex-col items-center gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview or public URL */}
                <img src={previews.current.get(p) ?? urlFor(photoBase, p)} alt={`Photo ${i + 1}`} className="aspect-square w-full rounded-[18px] object-cover" />
                <button
                  type="button"
                  onClick={() => setV((prev) => ({ ...prev, photoPaths: prev.photoPaths.filter((x) => x !== p) }))}
                  className="focus-ring min-h-[44px] rounded-full px-3 text-[15px] font-semibold text-moon-muted underline underline-offset-4"
                >
                  Remove photo {i + 1}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {v.photoPaths.length < L.maxPhotos ? (
          <label className="pill-button cursor-pointer self-start border-2 border-moon-muted text-moon focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-sun">
            {uploading ? "Uploading…" : "Add a photo"}
            <input
              type="file"
              accept={PHOTO_ACCEPT}
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                void upload(e.target.files?.[0], "photo");
                e.target.value = "";
              }}
            />
          </label>
        ) : null}
        {err("photos")}
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="price" className={labelClass}>Price in rupees (0 for free)</label>
        <input id="price" type="text" inputMode="numeric"  value={v.priceRupees} disabled={priceLocked.locked} onChange={(e) => set("priceRupees", e.target.value)} className={`${fieldClass} min-h-[52px]`} {...a11y("price")} />
        {err("price")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="upiId" className={labelClass}>Your UPI ID (guests pay you here)</label>
        <input id="upiId" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="For example, name@okaxis" value={v.upiId} disabled={priceLocked.locked} onChange={(e) => set("upiId", e.target.value)} className={`${fieldClass} min-h-[52px]`} {...a11y("upiId")} aria-describedby={[errors.upiId ? "upiId-error" : null, priceLocked.locked ? null : "upiId-hint"].filter(Boolean).join(" ") || undefined} />
        {/* A UPI ID on a credit card can't receive money from people; other apps say it doesn't exist (found on production, 5 Dec). */}
        {priceLocked.locked ? null : (
          <p id="upiId-hint" className="text-[15px] font-medium text-moon-muted">
            Use a UPI ID linked to your bank account, not a credit card. Send ₹1 to it from another app to check.
          </p>
        )}
        {err("upiId")}
        {priceLocked.locked && priceLocked.reason ? <p className="text-[15px] font-medium text-moon-muted">{priceLocked.reason}</p> : null}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="capacity" className={labelClass}>How many people can come</label>
        <input id="capacity" type="text" inputMode="numeric"  value={v.capacity} onChange={(e) => set("capacity", e.target.value)} className={`${fieldClass} min-h-[52px] max-w-[160px]`} {...a11y("capacity")} />
        {err("capacity")}
      </div>

      <div className="flex flex-col gap-1">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-4">
          <input
            type="checkbox"
            checked={v.approval || paid}
            disabled={paid}
            aria-describedby={paid ? "approval-paid" : undefined}
            onChange={(e) => set("approval", e.target.checked)}
            className="focus-ring h-6 w-6 accent-sun"
          />
          <span className="text-[17px] text-moon">I approve each request</span>
        </label>
        {paid ? (
          <p id="approval-paid" className="text-[15px] font-medium text-moon-muted">
            Paid events always need your approval, so you can check each payment.
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="customQuestion" className={labelClass}>One question for guests (optional)</label>
        <input id="customQuestion" type="text" maxLength={L.customQuestion} value={v.customQuestion} onChange={(e) => set("customQuestion", e.target.value)} className={`${fieldClass} min-h-[52px]`} {...a11y("customQuestion")} />
        {err("customQuestion")}
      </div>

      {errors.form ? (
        <p data-field="form" tabIndex={-1} className="text-[15px] font-semibold text-sun">
          {errors.form}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 pb-8">
        {isPublished ? (
          <button type="submit" disabled={busy} className="pill-button w-full bg-sun text-ink-on-sun disabled:opacity-70">
            {pending ? "Saving…" : "Save changes"}
          </button>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={() => void run("publish")} className="pill-button w-full bg-sun text-ink-on-sun disabled:opacity-70">
              {pending === "publish" ? "Publishing…" : "Publish"}
            </button>
            <button type="submit" disabled={busy} className="pill-button w-full border-2 border-moon-muted text-moon disabled:opacity-70">
              {pending === "draft" ? "Saving…" : saved ? "Saved" : "Save draft"}
            </button>
          </>
        )}
        {v.id ? (
          <a href={`/host/events/${v.id}/preview`} className="pill-button w-full text-moon underline underline-offset-4">
            Preview as a guest
          </a>
        ) : null}
      </div>
    </form>
  );
}
