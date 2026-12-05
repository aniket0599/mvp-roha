"use client";

import { useState, type MouseEvent } from "react";
import { track } from "@/lib/analytics/client";
import { UPI_APPS, appPayLink, platformOf, type UpiApp } from "@/lib/events/upi";

/**
 * One button per UPI app, because a plain UPI link opens whichever app the phone chose,
 * which can be WhatsApp. "Copy UPI ID" covers every other app, and any app that refuses
 * the link. The app buttons are for touch screens; anything else gets the QR.
 */
export function PayButtons({ link, upiId, price }: { link: string; upiId: string; price: string }) {
  const [copied, setCopied] = useState(false);
  const [showValue, setShowValue] = useState(false);

  // The href stays the plain link, so the server markup (and the host's preview) is the same
  // for every phone; the named app is chosen on tap.
  function open(app: UpiApp, e: MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    track("pay_started", { app });
    window.location.href = appPayLink(app, link, platformOf(navigator.userAgent, navigator.maxTouchPoints));
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      track("upi_copied", { what: "upi_id" });
    } catch {
      // The clipboard can be refused (permissions, old browsers): show the ID to select.
      setShowValue(true);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="hidden grid-cols-3 gap-2 [@media(pointer:coarse)]:grid">
        {UPI_APPS.map(({ app, name }) => (
          <a
            key={app}
            href={link}
            onClick={(e) => open(app, e)}
            aria-label={`Pay in ${name}`}
            className="pill-button bg-sun px-2 text-[16px] text-ink-on-sun"
          >
            {name}
          </a>
        ))}
      </div>
      <button type="button" onClick={copy} className="pill-button w-full border-2 border-moon-muted text-[16px] text-moon">
        {copied ? "UPI ID copied" : "Copy UPI ID and pay in any app"}
      </button>
      <p role="status" className={copied ? "text-[15px] font-semibold text-moon-muted" : "sr-only"}>
        {copied ? `Open any UPI app, paste it and pay ${price}.` : ""}
      </p>
      {showValue ? (
        <p className="text-[15px] text-moon-muted">
          <span className="select-all break-words font-semibold text-moon">{upiId}</span> Copy it, then open any UPI app and pay {price}.
        </p>
      ) : null}
    </div>
  );
}
