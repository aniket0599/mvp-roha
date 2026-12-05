"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitPayment } from "@/lib/events/join-actions";
import { PhotoError, preparePhoto } from "@/lib/profile/photo";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { fieldClass, labelClass } from "./RequestForm";

type Field = "reference" | "screenshot" | "form";
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Step 2 (approved, paid): the 12-digit UPI reference and/or a screenshot, then "Send payment".
 * The screenshot goes into the guest's own folder first. Sending again corrects the proof.
 */
export function ProofForm({ eventId, requestId, correcting = false }: { eventId: string; requestId: string; correcting?: boolean }) {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [screenshot, setScreenshot] = useState<{ path: string; preview: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  async function upload(file: File | undefined) {
    if (!file) return;
    setErrors({});
    if (!TYPES.includes(file.type)) {
      setErrors({ screenshot: "Use a JPG, PNG or WebP image." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrors({ screenshot: "That image is over 5 MB. Use a smaller screenshot." });
      return;
    }
    setUploading(true);
    try {
      const supabase = createBrowserSupabase();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new PhotoError("Sign in again to add a screenshot.");
      // Large enough that the 12-digit reference stays readable.
      const blob = await preparePhoto(file, { maxSide: 2560, maxInputBytes: MAX_BYTES });
      const path = `${eventId}/${user.id}/${crypto.randomUUID()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
      const { error } = await supabase.storage.from("payment-proofs").upload(path, blob, { contentType: blob.type, upsert: false });
      if (error) throw new PhotoError("The screenshot didn't upload. Check your connection and try again.");
      setScreenshot({ path, preview: URL.createObjectURL(blob) });
    } catch (e) {
      setErrors({ screenshot: e instanceof PhotoError ? e.message : "The screenshot didn't upload. Try again." });
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending || uploading) return;
    const ref = reference.replace(/\s/g, "");
    const next: Partial<Record<Field, string>> = {};
    if (!ref && !screenshot) next.reference = "Add the 12-digit UPI reference or a screenshot.";
    else if (ref && !/^\d{12}$/.test(ref)) next.reference = "A UPI reference is 12 digits.";
    setErrors(next);
    if (next.reference) {
      document.getElementById("reference")?.focus();
      return;
    }
    setSending(true);
    try {
      const result = await submitPayment({ requestId, reference: ref, screenshotPath: screenshot?.path ?? null });
      if (!result.ok) {
        setErrors({ [result.field]: result.message });
        if (result.field === "reference") document.getElementById("reference")?.focus();
        if (result.field === "form") router.refresh();
        return;
      }
      setReference("");
      setScreenshot(null);
      router.refresh();
    } catch {
      setErrors({ form: "That didn't send. Check your connection and try again." });
    } finally {
      setSending(false);
    }
  }

  const err = (f: Field) =>
    errors[f] ? (
      <p id={`${f}-error`} className="text-[15px] font-semibold text-sun">
        {errors[f]}
      </p>
    ) : null;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <p className="sr-only" role="status" aria-live="polite">
        {Object.values(errors).filter(Boolean).join(" ") || (uploading ? "Uploading the screenshot" : sending ? "Sending your payment" : "")}
      </p>
      <div className="flex flex-col gap-2">
        <label htmlFor="reference" className={labelClass}>
          UPI reference (12 digits)
        </label>
        <input
          id="reference"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          aria-invalid={errors.reference ? true : undefined}
          aria-describedby={errors.reference ? "reference-error" : undefined}
          className={`${fieldClass} min-h-[52px] tabular-nums`}
        />
        {err("reference")}
      </div>
      <div className="flex flex-col items-start gap-2">
        <label className="pill-button cursor-pointer border-2 border-moon-muted text-moon focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-sun">
          {uploading ? "Uploading…" : screenshot ? "Change screenshot" : "Or add a screenshot"}
          <input
            id="screenshot"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={uploading || sending}
            aria-describedby={errors.screenshot ? "screenshot-error" : undefined}
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {screenshot ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview
          <img src={screenshot.preview} alt="Your payment screenshot" className="h-[120px] w-auto rounded-[14px]" />
        ) : null}
        {err("screenshot")}
      </div>
      {err("form")}
      <button type="submit" disabled={sending || uploading} className="pill-button w-full bg-moon text-deep-lilac disabled:opacity-70">
        {sending ? "Sending…" : correcting ? "Send corrected payment" : "Send payment"}
      </button>
    </form>
  );
}
