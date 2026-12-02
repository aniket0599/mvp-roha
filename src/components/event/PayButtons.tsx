"use client";

import { useState } from "react";
import { track } from "@/lib/analytics/client";

/** "Pay ₹800" opens the UPI app. Copy buttons are the fallback when an app refuses the link. */
export function PayButtons({ link, upiId, amount, label }: { link: string; upiId: string; amount: string; label: string }) {
  const [copied, setCopied] = useState<"upi_id" | "amount" | null>(null);
  const [showValues, setShowValues] = useState(false);

  async function copy(what: "upi_id" | "amount", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      track("upi_copied", { what });
    } catch {
      // The clipboard can be refused (permissions, old browsers): show the values to select.
      setShowValues(true);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Phones only: a laptop has no UPI app to open, so it gets the QR instead. */}
      <a href={link} onClick={() => track("pay_started")} className="pill-button w-full bg-sun text-ink-on-sun md:hidden">
        {label}
      </a>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => copy("upi_id", upiId)} className="pill-button border-2 border-moon-muted text-[15px] text-moon">
          {copied === "upi_id" ? "UPI ID copied" : "Copy UPI ID"}
        </button>
        <button type="button" onClick={() => copy("amount", amount)} className="pill-button border-2 border-moon-muted text-[15px] text-moon">
          {copied === "amount" ? "Amount copied" : "Copy amount"}
        </button>
      </div>
      <p role="status" className="sr-only">
        {copied === "upi_id" ? "UPI ID copied" : copied === "amount" ? "Amount copied" : ""}
      </p>
      {showValues ? (
        <p className="select-all break-words text-[15px] text-moon">
          {upiId}, {amount}
        </p>
      ) : null}
    </div>
  );
}
