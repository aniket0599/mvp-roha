"use client";

import { useRef, useState } from "react";
import { PHOTO_ACCEPT, type ProfileErrors } from "@/lib/profile/rules";
import { PhotoError, preparePhoto } from "@/lib/profile/photo";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { Avatar } from "./Avatar";

const FAILED = "That photo didn't upload. Check your connection and try again.";

/** Picks, re-encodes and uploads a photo into the person's own folder. Saving the profile keeps it. */
export function PhotoField({
  userId,
  name,
  initialUrl,
  onPath,
  uploading,
  onUploading,
  errors,
}: {
  userId: string;
  name: string;
  initialUrl: string | null;
  onPath: (path: string) => void;
  uploading: boolean;
  onUploading: (busy: boolean) => void;
  errors: ProfileErrors;
}) {
  const [preview, setPreview] = useState(initialUrl);
  const [failed, setFailed] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const error = failed ?? errors.photo ?? null;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setFailed(null);
    onUploading(true);
    try {
      const blob = await preparePhoto(file);
      const path = `${userId}/${crypto.randomUUID()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
      const { error: uploadError } = await createBrowserSupabase()
        .storage.from("avatars")
        .upload(path, blob, { contentType: blob.type, upsert: false });
      if (uploadError) throw new PhotoError(FAILED);
      onPath(path);
      setPreview(URL.createObjectURL(blob));
    } catch (e) {
      setFailed(e instanceof PhotoError ? e.message : FAILED);
    } finally {
      onUploading(false);
      if (picker.current) picker.current.value = "";
    }
  }

  return (
    <div data-field className="flex flex-col gap-3">
      <div className="flex items-center gap-5">
        <Avatar name={name} url={preview} size={96} />
        <div className="flex flex-col items-start gap-2">
          <label
            htmlFor="photo"
            className="pill-button cursor-pointer border-2 border-moon-muted text-moon focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-sun"
          >
            {uploading ? "Uploading…" : preview ? "Change photo" : "Add a photo"}
            <input
              ref={picker}
              id="photo"
              type="file"
              accept={PHOTO_ACCEPT}
              className="sr-only"
              disabled={uploading}
              aria-describedby={error ? "photo-error" : undefined}
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
          {preview && !uploading ? (
            <button
              type="button"
              onClick={() => {
                onPath("");
                setPreview(null);
              }}
              className="focus-ring min-h-[44px] rounded-full px-3 text-[15px] font-semibold text-moon-muted underline underline-offset-4"
            >
              Remove photo
            </button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p id="photo-error" role="alert" className="text-[15px] font-semibold text-sun">
          {error}
        </p>
      ) : null}
    </div>
  );
}
