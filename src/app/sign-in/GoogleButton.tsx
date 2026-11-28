"use client";

import { track } from "@/lib/analytics/client";
import { signInWithGoogle } from "./actions";

export function GoogleButton({ next }: { next: string }) {
  return (
    <form action={signInWithGoogle} onSubmit={() => track("sign_in_google_started")}>
      <input type="hidden" name="next" value={next} />
      <button type="submit" className="pill-button w-full bg-moon text-deep-lilac">
        Continue with Google
      </button>
    </form>
  );
}
