"use client";

import { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { saveProfile, type SaveState } from "@/lib/profile/actions";
import { HOOK_MAX, NAME_MAX } from "@/lib/profile/rules";
import { PhotoError, preparePhoto } from "@/lib/profile/photo";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { Avatar } from "./Avatar";

type Props = {
  mode: "welcome" | "edit";
  userId: string;
  next?: string;
  initial: { name: string; hook: string; photoPath: string | null; photoUrl: string | null };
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

export function ProfileForm({ mode, userId, next = "", initial }: Props) {
  const [state, action] = useFormState<SaveState, FormData>(saveProfile, { status: "idle" });
  const errors = state.status === "error" ? state.errors : {};
  const [name, setName] = useState(initial.name);
  const [hook, setHook] = useState(initial.hook);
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
    const first = state.errors.name ? "name" : state.errors.hook ? "hook" : null;
    if (first) formRef.current?.querySelector<HTMLElement>(`#${first}`)?.focus();
  }, [state]);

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
          maxLength={NAME_MAX}
          value={name}
          onChange={(e) => setName(e.target.value)}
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
        <label htmlFor="hook" className="text-[15px] font-semibold text-moon-muted">
          One interesting thing about you
        </label>
        <textarea
          id="hook"
          name="hook"
          rows={3}
          maxLength={HOOK_MAX}
          value={hook}
          onChange={(e) => setHook(e.target.value)}
          aria-invalid={errors.hook ? true : undefined}
          aria-describedby={errors.hook ? "hook-error" : "hook-count"}
          className={`${fieldClass} resize-none`}
        />
        <p id="hook-count" className="text-right text-[13px] font-medium text-moon-muted">
          {[...hook].length}/{HOOK_MAX}
        </p>
        {errors.hook ? (
          <p id="hook-error" role="alert" className="-mt-2 text-[15px] font-semibold text-sun">
            {errors.hook}
          </p>
        ) : null}
      </div>

      {errors.form ? (
        <p role="alert" className="text-[15px] font-semibold text-sun">
          {errors.form}
        </p>
      ) : null}
      <SaveButton busy={uploading} label={mode === "edit" ? "Save changes" : "Done"} />
    </form>
  );
}
