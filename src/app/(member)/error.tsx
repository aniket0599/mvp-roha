"use client";

import { EmptyScreen } from "@/components/EmptyScreen";

export default function MemberError({ reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyScreen title="That didn't load." line="Check your connection and try again.">
      <button type="button" onClick={reset} className="pill-button mt-8 self-start bg-moon text-deep-lilac">
        Try again
      </button>
    </EmptyScreen>
  );
}
