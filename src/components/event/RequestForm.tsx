"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sendRequest } from "@/lib/events/join-actions";
import { PhotoError, preparePhoto } from "@/lib/profile/photo";
import { createBrowserSupabase } from "@/lib/supabase/browser";

const fieldClass =
  "focus-ring w-full rounded-[22px] border-2 border-moon-muted bg-transparent px-5 py-3 text-[17px] text-moon placeholder:text-moon-muted aria-[invalid=true]:border-sun";
const labelClass = "text-[15px] font-semibold text-moon-muted";

type Field = "reference" | "screenshot" | "answer" | "form";

/**
 * Proof (paid events) and the host's question, then "Send request". The screenshot is
 * uploaded first into the guest's own folder; the request and its payment are then
 * created together in one database call.
 */
export function RequestForm({ eventId, paid, question }: { eventId: string; paid: boolean; question: string | null }) {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [answer, setAnswer] = useState("");
  const [screenshot, setScreenshot] = useState<{ path: string; preview: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  async function upload(file: File | undefined) {
    if (!file) return;
    setErrors({});
    setUploading(true);
    try {
      const supabase = createBrowserSupabase();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new PhotoError("Sign in again to add a screenshot.");
      // Keep the screenshot large enough that the 12-digit reference stays readable.
      const blob = await preparePhoto(file, { maxSide: 2560, maxInputBytes: 25 * 1024 * 1024 });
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
    if (paid && !ref && !screenshot) next.reference = "Add the 12-digit UPI reference or a screenshot.";
    if (ref && !/^\d{12}$/.test(ref)) next.reference = "A UPI reference is 12 digits.";
    if ([...answer].length > 300) next.answer = "Keep it to 300 characters.";
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(next.reference ? "reference" : "answer")?.focus();
      return;
    }
    setSending(true);
    try {
      const result = await sendRequest({ eventId, answer, reference: ref, screenshotPath: screenshot?.path ?? null });
      if (!result.ok) {
        setErrors({ [result.field]: result.message });
        if (result.field !== "form") document.getElementById(result.field)?.focus();
        return;
      }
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
        {Object.values(errors).filter(Boolean).join(" ") || (uploading ? "Uploading the screenshot" : sending ? "Sending your request" : "")}
      </p>
      {paid ? (
        <>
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
        </>
      ) : null}
      {question ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="answer" className={labelClass}>
            {question}
          </label>
          <textarea
            id="answer"
            rows={2}
            maxLength={300}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            aria-invalid={errors.answer ? true : undefined}
            aria-describedby={errors.answer ? "answer-error" : undefined}
            className={`${fieldClass} resize-none`}
          />
          {err("answer")}
        </div>
      ) : null}
      {err("form")}
      {/* Paid events: the UPI app is the loud step; sending is the quiet follow-up. */}
      <button
        type="submit"
        disabled={sending || uploading}
        className={`pill-button w-full disabled:opacity-70 ${paid ? "bg-moon text-deep-lilac" : "bg-sun text-ink-on-sun"}`}
      >
        {sending ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
