"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sendRequest } from "@/lib/events/join-actions";

export const fieldClass =
  "focus-ring w-full rounded-[22px] border-2 border-moon-muted bg-transparent px-5 py-3 text-[17px] text-moon placeholder:text-moon-muted aria-[invalid=true]:border-sun";
export const labelClass = "text-[15px] font-semibold text-moon-muted";

type Field = "answer" | "instagram" | "linkedin" | "form";

/**
 * Step 1: "Request to join". The host's question, and on a paid event an Instagram or
 * LinkedIn link when the guest hasn't added one (only the host sees it). No payment here:
 * the host approves first.
 */
export function RequestForm({
  eventId,
  paid,
  question,
  needsSocial,
}: {
  eventId: string;
  paid: boolean;
  question: string | null;
  needsSocial: boolean;
}) {
  const router = useRouter();
  const [answer, setAnswer] = useState("");
  const [instagram, setInstagram] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    const next: Partial<Record<Field, string>> = {};
    if ([...answer].length > 300) next.answer = "Keep it to 300 characters.";
    if (needsSocial && !instagram.trim() && !linkedin.trim()) next.instagram = "Add your Instagram or LinkedIn. Only the host sees it.";
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(next.instagram ? "instagram" : "answer")?.focus();
      return;
    }
    setSending(true);
    try {
      const result = await sendRequest({
        eventId,
        answer,
        ...(needsSocial ? { instagram, linkedin } : {}),
      });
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
        {Object.values(errors).filter(Boolean).join(" ") || (sending ? "Sending your request" : "")}
      </p>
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
      {needsSocial ? (
        <fieldset className="flex flex-col gap-3">
          <legend id="social-hint" className={`${labelClass} mb-2`}>
            Your Instagram or LinkedIn. Only {paid ? "the host" : "hosts"} see it.
          </legend>
          <label htmlFor="instagram" className="sr-only">
            Instagram handle
          </label>
          <input
            id="instagram"
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Instagram, like @maya.k"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            aria-invalid={errors.instagram ? true : undefined}
            aria-describedby={errors.instagram ? "social-hint instagram-error" : "social-hint"}
            className={`${fieldClass} min-h-[52px]`}
          />
          {err("instagram")}
          <label htmlFor="linkedin" className="sr-only">
            LinkedIn profile link
          </label>
          <input
            id="linkedin"
            type="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="LinkedIn, like linkedin.com/in/maya-k"
            value={linkedin}
            onChange={(e) => setLinkedin(e.target.value)}
            aria-invalid={errors.linkedin ? true : undefined}
            aria-describedby={errors.linkedin ? "social-hint linkedin-error" : "social-hint"}
            className={`${fieldClass} min-h-[52px]`}
          />
          {err("linkedin")}
        </fieldset>
      ) : null}
      {err("form")}
      <button type="submit" disabled={sending} className="pill-button w-full bg-sun text-ink-on-sun disabled:opacity-70">
        {sending ? "Sending…" : "Request to join"}
      </button>
    </form>
  );
}
