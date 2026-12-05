"use client";

import { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { saveProfile, type SaveState } from "@/lib/profile/actions";
import { BIO_MAX, HOOK_MAX, NAME_MAX, PITCH_EXAMPLES, WEEKENDS_MAX } from "@/lib/profile/rules";

/** Cuts by code points, like the database (HTML maxLength counts an emoji as two). */
const clip = (v: string, max: number) => ([...v].length > max ? [...v].slice(0, max).join("") : v);
import { PhotoError, preparePhoto } from "@/lib/profile/photo";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { Avatar } from "./Avatar";

type Props = {
  mode: "welcome" | "edit";
  userId: string;
  next?: string;
  initial: {
    name: string;
    hook: string;
    weekends: string;
    instagram: string;
    linkedin: string;
    photoPath: string | null;
    photoUrl: string | null;
  };
  /** Hosts also write a bio and choose whether their Instagram shows on their host profile. */
  host?: { bio: string; showInstagram: boolean };
};

function SaveButton({ busy, label }: { busy: boolean; label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || busy}
      className="pill-button w-full bg-sun text-ink-on-sun disabled:opacity-70"
    >
      {pending ? "Saving…" : label}
    </button>
  );
}

const fieldClass =
  "focus-ring w-full rounded-[22px] border-2 border-moon-muted bg-transparent px-5 py-3 text-[17px] text-moon placeholder:text-moon-muted aria-[invalid=true]:border-sun";

export function ProfileForm({ mode, userId, next = "", initial, host }: Props) {
  const [state, action] = useFormState<SaveState, FormData>(saveProfile, { status: "idle" });
  const errors = state.status === "error" ? state.errors : {};
  const [name, setName] = useState(initial.name);
  const [hook, setHook] = useState(initial.hook);
  const [weekends, setWeekends] = useState(initial.weekends);
  const [bio, setBio] = useState(host?.bio ?? "");
  const [example, setExample] = useState(0);
  const [photoPath, setPhotoPath] = useState(initial.photoPath ?? "");
  const [preview, setPreview] = useState<string | null>(initial.photoUrl);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setPhotoError(null);
    setUploading(true);
    try {
      const blob = await preparePhoto(file);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await createBrowserSupabase()
        .storage.from("avatars")
        .upload(path, blob, { contentType: blob.type, upsert: false });
      if (error) throw new PhotoError("That photo didn't upload. Check your connection and try again.");
      setPhotoPath(path);
      setPreview(URL.createObjectURL(blob));
    } catch (e) {
      setPhotoError(e instanceof PhotoError ? e.message : "That photo didn't upload. Check your connection and try again.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  // After a failed save, move focus to the first field with an error.
  useEffect(() => {
    if (state.status !== "error") return;
    const first = (["name", "hook", "weekends", "instagram", "linkedin", "bio"] as const).find((f) => state.errors[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`#${first}`)?.focus();
  }, [state]);

  // A new example pitch every few seconds while the field is empty (placeholder only).
  useEffect(() => {
    if (hook) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const t = window.setInterval(() => setExample((i) => (i + 1) % PITCH_EXAMPLES.length), 3500);
    return () => window.clearInterval(t);
  }, [hook]);

  const error = (f: keyof typeof errors) =>
    errors[f] ? (
      <p id={`${f}-error`} role="alert" className="text-[15px] font-semibold text-sun">
        {errors[f]}
      </p>
    ) : null;
  const label = "text-[15px] font-semibold text-moon-muted";

  const shownPhotoError = photoError ?? errors.photo ?? null;

  return (
    <form ref={formRef} action={action} noValidate className="flex flex-col gap-6">
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="photo_path" value={photoPath} />

      <div className="flex items-center gap-5">
        <Avatar name={name} url={preview} size={96} />
        <div className="flex flex-col items-start gap-2">
          <label
            htmlFor="photo"
            className="pill-button cursor-pointer border-2 border-moon-muted text-moon focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-sun"
          >
            {uploading ? "Uploading…" : preview ? "Change photo" : "Add a photo"}
            <input
              ref={fileInput}
              id="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploading}
              aria-describedby={shownPhotoError ? "photo-error" : undefined}
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
          {preview && !uploading ? (
            <button
              type="button"
              onClick={() => {
                setPhotoPath("");
                setPreview(null);
              }}
              className="focus-ring min-h-[44px] rounded-full px-3 text-[15px] font-semibold text-moon-muted underline underline-offset-4"
            >
              Remove photo
            </button>
          ) : null}
        </div>
      </div>
      {shownPhotoError ? (
        <p id="photo-error" role="alert" className="-mt-3 text-[15px] font-semibold text-sun">
          {shownPhotoError}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <label htmlFor="name" className="text-[15px] font-semibold text-moon-muted">
          First name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="given-name"
          value={name}
          onChange={(e) => setName(clip(e.target.value, NAME_MAX))}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "name-error" : undefined}
          className={`${fieldClass} min-h-[52px]`}
        />
        {errors.name ? (
          <p id="name-error" role="alert" className="text-[15px] font-semibold text-sun">
            {errors.name}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="hook" className={label}>
          Your one-line pitch
        </label>
        <p id="hook-hint" className="text-[15px] text-moon-muted">
          Imagine you&apos;re being introduced to the table. Pitch yourself in one line.
        </p>
        <textarea
          id="hook"
          name="hook"
          rows={2}
          placeholder={PITCH_EXAMPLES[example]}
          value={hook}
          onChange={(e) => setHook(clip(e.target.value, HOOK_MAX))}
          aria-invalid={errors.hook ? true : undefined}
          aria-describedby={errors.hook ? "hook-hint hook-error" : "hook-hint hook-count"}
          className={`${fieldClass} resize-none`}
        />
        <p id="hook-count" className="text-right text-[13px] font-medium text-moon-muted">
          {[...hook].length}/{HOOK_MAX}
        </p>
        {error("hook")}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="weekends" className={label}>
          Find me on weekends… <span className="font-medium">(optional)</span>
        </label>
        <input
          id="weekends"
          name="weekends"
          type="text"
          placeholder="…at the Sunday flea market"
          value={weekends}
          onChange={(e) => setWeekends(clip(e.target.value, WEEKENDS_MAX))}
          aria-invalid={errors.weekends ? true : undefined}
          aria-describedby={errors.weekends ? "weekends-error" : undefined}
          className={`${fieldClass} min-h-[52px]`}
        />
        {error("weekends")}
      </div>

      <fieldset className="flex flex-col gap-4">
        <legend className="text-[17px] font-semibold text-moon">Instagram and LinkedIn</legend>
        <p id="links-hint" className="-mt-2 text-[15px] text-moon-muted">
          Only you, huco and the hosts of events you request see these. Paid events need one.
        </p>
        <div className="flex flex-col gap-2">
          <label htmlFor="instagram" className={label}>
            Instagram handle
          </label>
          <input
            id="instagram"
            name="instagram"
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="@yourname"
            defaultValue={initial.instagram}
            aria-invalid={errors.instagram ? true : undefined}
            aria-describedby={errors.instagram ? "links-hint instagram-error" : "links-hint"}
            className={`${fieldClass} min-h-[52px]`}
          />
          {error("instagram")}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="linkedin" className={label}>
            LinkedIn profile link
          </label>
          <input
            id="linkedin"
            name="linkedin"
            type="url"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="linkedin.com/in/yourname"
            defaultValue={initial.linkedin}
            aria-invalid={errors.linkedin ? true : undefined}
            aria-describedby={errors.linkedin ? "links-hint linkedin-error" : "links-hint"}
            className={`${fieldClass} min-h-[52px]`}
          />
          {error("linkedin")}
        </div>
      </fieldset>

      {host ? (
        <fieldset className="flex flex-col gap-4">
          <legend className="text-[17px] font-semibold text-moon">Your host profile</legend>
          <div className="flex flex-col gap-2">
            <label htmlFor="bio" className={label}>
              Short bio
            </label>
            <textarea
              id="bio"
              name="bio"
              rows={4}
                  value={bio}
              onChange={(e) => setBio(clip(e.target.value, BIO_MAX))}
              aria-invalid={errors.bio ? true : undefined}
              aria-describedby={errors.bio ? "bio-error" : "bio-count"}
              className={`${fieldClass} resize-none`}
            />
            <p id="bio-count" className="text-right text-[13px] font-medium text-moon-muted">
              {[...bio].length}/{BIO_MAX}
            </p>
            {error("bio")}
          </div>
          <label className="flex min-h-[44px] items-center gap-3 text-[17px] text-moon">
            <input
              type="checkbox"
              name="show_instagram"
              defaultChecked={host.showInstagram}
              className="focus-ring h-6 w-6 accent-[#B9F2C6]"
            />
            Show my Instagram on my host profile
          </label>
        </fieldset>
      ) : null}

      {errors.form ? (
        <p role="alert" className="text-[15px] font-semibold text-sun">
          {errors.form}
        </p>
      ) : null}
      <SaveButton busy={uploading} label={mode === "edit" ? "Save changes" : "Done"} />
    </form>
  );
}
