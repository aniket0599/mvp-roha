"use client";

import { useEffect } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { track } from "@/lib/analytics/client";
import { sendLink, type LinkState } from "./actions";

function SendButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="pill-button w-full bg-sun text-ink-on-sun disabled:opacity-70">
      {pending ? "Sending…" : "Email me a link"}
    </button>
  );
}

/** `linkError` comes from a failed callback; it clears once a new link is sent. */
export function EmailLinkForm({ next, linkError }: { next: string; linkError?: string }) {
  const [state, action] = useFormState<LinkState, FormData>(sendLink, { status: "idle" });

  useEffect(() => {
    // Signed-out analytics go through /api/events, the only place the service role writes them.
    if (state.status === "sent") track("sign_in_link_requested");
  }, [state]);

  if (state.status === "sent") {
    return (
      <div role="status" className="rounded-poster bg-night-raised p-6">
        <p className="display text-[44px]">Check your inbox.</p>
        <p className="mt-3 break-words text-[17px] font-medium text-moon-muted">Link sent to {state.email}</p>
      </div>
    );
  }

  const emailError = state.status === "error" && state.field === "email" ? state.message : null;
  const formError = state.status === "error" && state.field === "form" ? state.message : null;

  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      {linkError && state.status === "idle" ? (
        <p role="alert" className="mb-2 text-[17px] font-semibold text-sun">
          {linkError}
        </p>
      ) : null}
      <input type="hidden" name="next" value={next} />
      <label htmlFor="email" className="sr-only">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        placeholder="Your email"
        aria-invalid={emailError ? true : undefined}
        aria-describedby={emailError ? "email-error" : undefined}
        className="focus-ring min-h-[52px] rounded-full border-2 border-moon-muted bg-transparent px-6 text-[17px] text-moon placeholder:text-moon-muted aria-[invalid=true]:border-sun"
      />
      {emailError ? (
        <p id="email-error" role="alert" className="px-6 text-[15px] font-semibold text-sun">
          {emailError}
        </p>
      ) : null}
      <SendButton />
      {formError ? (
        <p role="alert" className="px-6 text-[15px] font-semibold text-sun">
          {formError}
        </p>
      ) : null}
    </form>
  );
}
