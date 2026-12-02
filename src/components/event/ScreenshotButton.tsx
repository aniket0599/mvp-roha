"use client";

import { useRef } from "react";

/** The payment screenshot, opened larger in a dialog (Escape closes it). */
export function ScreenshotButton({ url, name }: { url: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="focus-ring inline-flex min-h-[44px] items-center rounded-full text-[15px] font-semibold text-moon underline underline-offset-4">
        See {name}&apos;s payment screenshot
      </button>
      <dialog ref={dialog} aria-label={`${name}'s payment screenshot`} className="max-h-[92dvh] w-[min(96vw,520px)] rounded-[22px] bg-moon p-3 backdrop:bg-night/80">
        {/* eslint-disable-next-line @next/next/no-img-element -- signed, expiring Storage URL */}
        <img src={url} alt={`${name}'s payment screenshot`} className="max-h-[80dvh] w-full rounded-[14px] object-contain" />
        <div className="mt-3 flex flex-col gap-2">
          <a href={url} target="_blank" rel="noopener noreferrer" className="pill-button w-full border-2 border-night text-night">
            Open full size
          </a>
          <form method="dialog">
            <button className="pill-button w-full bg-night text-moon">Close</button>
          </form>
        </div>
      </dialog>
    </>
  );
}
