"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { decideRequest } from "@/lib/events/decide-actions";

/** Approve or decline one waiting request. A paid decline first asks about the refund. */
export function RequestActions({
  requestId,
  name,
  refund,
  full,
}: {
  requestId: string;
  name: string;
  refund: string | null;
  full: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "in" | "declined">(null);
  const [message, setMessage] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  async function decide(decision: "in" | "declined") {
    if (busy) return;
    setBusy(decision);
    setMessage(null);
    try {
      const result = await decideRequest(requestId, decision);
      // Refresh only on success; an error stays on screen until the host reloads (B3).
      if (result.ok) router.refresh();
      else setMessage(result.message);
    } catch {
      setMessage("That didn't save. Check your connection and try again.");
    } finally {
      setBusy(null);
      dialog.current?.close();
    }
  }

  useEffect(() => {
    const d = dialog.current;
    const back = () => opener.current?.focus();
    d?.addEventListener("close", back);
    return () => d?.removeEventListener("close", back);
  }, []);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy !== null || full}
          onClick={() => decide("in")}
          className="pill-button bg-mint text-night disabled:opacity-60"
        >
          {busy === "in" ? "Approving…" : `Approve ${name}`}
        </button>
        <button
          ref={opener}
          type="button"
          disabled={busy !== null}
          onClick={() => (refund ? dialog.current?.showModal() : decide("declined"))}
          className="pill-button border-2 border-moon-muted text-moon disabled:opacity-60"
        >
          {busy === "declined" ? "Declining…" : `Decline ${name}`}
        </button>
      </div>
      {full ? <p className="text-[15px] font-semibold text-moon-muted">The event is full.</p> : null}
      <p role="status" aria-live="polite" className="text-[15px] font-semibold text-sun">
        {message ?? (busy === "in" ? `Approving ${name}` : busy === "declined" ? `Declining ${name}` : "")}
      </p>
      {refund ? (
        <dialog
          ref={dialog}
          aria-labelledby={`refund-${requestId}`}
          className="w-[min(92vw,420px)] rounded-[22px] bg-moon p-6 text-deep-lilac backdrop:bg-night/80"
        >
          <p id={`refund-${requestId}`} className="text-[19px] font-bold">
            Refunded {refund} to {name}?
          </p>
          <p className="mt-2 text-[15px]">Refund in your UPI app first, then decline.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {/* Cancel first and focused: the safe choice is the default (HIG alerts). */}
            <button type="button" autoFocus onClick={() => dialog.current?.close()} className="pill-button border-2 border-deep-lilac text-deep-lilac">
              Cancel
            </button>
            <button type="button" disabled={busy !== null} onClick={() => decide("declined")} className="pill-button bg-night text-moon">
              Yes, decline
            </button>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
