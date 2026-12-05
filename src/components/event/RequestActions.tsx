"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { decideRequest, type HostAction } from "@/lib/events/decide-actions";

const PENDING: Record<HostAction, string> = {
  approve: "Approving…",
  decline: "Declining…",
  confirm: "Confirming…",
  release: "Releasing…",
};

/**
 * The host's actions for one guest, by status: Approve or Decline a request; Release an
 * unpaid seat; Confirm or Release a payment to check. Releasing after a payment was sent
 * first asks whether the host checked their UPI app.
 */
export function RequestActions({
  requestId,
  name,
  status,
  full,
  price,
}: {
  requestId: string;
  name: string;
  status: "requested" | "approved_unpaid" | "payment_submitted";
  full: boolean;
  price: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<HostAction | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  async function act(action: HostAction) {
    if (busy) return;
    setBusy(action);
    setMessage(null);
    try {
      const result = await decideRequest(requestId, action, name);
      // Refresh only on success; an error stays on screen until the host reloads.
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

  const primary = "pill-button bg-mint text-night disabled:opacity-60";
  const quiet = "pill-button border-2 border-moon-muted text-moon disabled:opacity-60";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {status === "requested" ? (
          <>
            <button type="button" disabled={busy !== null || full} onClick={() => act("approve")} className={primary}>
              {busy === "approve" ? PENDING.approve : `Approve ${name}`}
            </button>
            <button type="button" disabled={busy !== null} onClick={() => act("decline")} className={quiet}>
              {busy === "decline" ? PENDING.decline : `Decline ${name}`}
            </button>
          </>
        ) : null}
        {status === "payment_submitted" ? (
          <button type="button" disabled={busy !== null} onClick={() => act("confirm")} className={primary}>
            {busy === "confirm" ? PENDING.confirm : "Confirm payment"}
          </button>
        ) : null}
        {status !== "requested" ? (
          <button
            ref={opener}
            type="button"
            disabled={busy !== null}
            onClick={() => (status === "payment_submitted" ? dialog.current?.showModal() : act("release"))}
            className={quiet}
          >
            {busy === "release" ? PENDING.release : "Release seat"}
          </button>
        ) : null}
      </div>
      {full && status === "requested" ? <p className="text-[15px] font-semibold text-moon-muted">The event is full.</p> : null}
      <p role="status" aria-live="polite" className="text-[15px] font-semibold text-sun">
        {message ?? (busy ? `${PENDING[busy].replace("…", "")} ${name}` : "")}
      </p>
      {status === "payment_submitted" ? (
        <dialog
          ref={dialog}
          aria-labelledby={`release-${requestId}`}
          className="w-[min(92vw,420px)] rounded-[22px] bg-moon p-6 text-deep-lilac backdrop:bg-night/80"
        >
          <p id={`release-${requestId}`} className="text-[19px] font-bold">
            You didn&apos;t find {price ?? "the payment"} from {name} in your UPI app?
          </p>
          <p className="mt-2 text-[15px]">If you did find it, refund it by hand before you release the seat.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {/* Cancel first and focused: the safe choice is the default (HIG alerts). */}
            <button type="button" autoFocus onClick={() => dialog.current?.close()} className="pill-button border-2 border-deep-lilac text-deep-lilac">
              Cancel
            </button>
            <button type="button" disabled={busy !== null} onClick={() => act("release")} className="pill-button bg-night text-moon">
              Release seat
            </button>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
