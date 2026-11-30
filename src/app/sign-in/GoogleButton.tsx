"use client";

import { useFormState, useFormStatus } from "react-dom";
import { track } from "@/lib/analytics/client";
import { signInWithGoogle, type GoogleState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="pill-button w-full gap-3 bg-moon text-deep-lilac disabled:opacity-70">
      <GoogleMark />
      {pending ? "Opening Google…" : "Continue with Google"}
    </button>
  );
}

/** Google's "G", drawn in its four colours on the Moon button. */
function GoogleMark() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export function GoogleButton({ next }: { next: string }) {
  const [state, action] = useFormState<GoogleState, FormData>(signInWithGoogle, { status: "idle" });
  return (
    <form action={action} onSubmit={() => track("sign_in_google_started")} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <Submit />
      {state.status === "error" ? (
        <p role="alert" className="px-6 text-[15px] font-semibold text-sun">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
