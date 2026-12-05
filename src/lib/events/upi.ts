/** The note shown in the payer's UPI app: plain ASCII, at most 50 characters. */
export function upiNote(title: string, firstName: string | null): string {
  const clean = (s: string) =>
    s
      .normalize("NFKD")
      .replace(/[^\x20-\x7E]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  // The guest's name is what the host matches on, so the title is what gets cut (QA B7).
  const name = clean(firstName ?? "").slice(0, 20);
  const room = 50 - (name ? name.length + 1 : 0);
  return [clean(title).slice(0, room).trim(), name].filter(Boolean).join(" ");
}

/** A UPI deep link that opens the phone's UPI app with the payee, amount and note filled in. */
export function upiLink({ upiId, payee, pricePaise, note }: { upiId: string; payee: string; pricePaise: number; note: string }): string {
  const params = [
    ["pa", upiId],
    ["pn", payee],
    ["am", (pricePaise / 100).toFixed(2)],
    ["cu", "INR"],
    ["tn", note],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return `upi://pay?${params}`;
}

export type UpiApp = "gpay" | "phonepe" | "paytm";
export type Platform = "android" | "ios" | "other";

export const UPI_APPS: { app: UpiApp; name: string }[] = [
  { app: "gpay", name: "GPay" },
  { app: "phonepe", name: "PhonePe" },
  { app: "paytm", name: "Paytm" },
];

const ANDROID_PACKAGE: Record<UpiApp, string> = {
  gpay: "com.google.android.apps.nbu.paisa.user",
  phonepe: "com.phonepe.app",
  paytm: "net.one97.paytm",
};

const IOS_SCHEME: Record<UpiApp, string> = {
  gpay: "gpay://upi/pay?",
  phonepe: "phonepe://pay?",
  paytm: "paytmmp://pay?",
};

/**
 * The same payment, opened in one named app. A plain upi:// link opens whichever app the
 * phone picked for UPI, which can be WhatsApp. Android names the app's package in an
 * intent link; iPhone has no chooser, so each app's own scheme is used.
 */
export function appPayLink(app: UpiApp, link: string, platform: Platform): string {
  const query = link.slice(link.indexOf("?") + 1);
  if (platform === "android") return `intent://pay?${query}#Intent;scheme=upi;package=${ANDROID_PACKAGE[app]};end`;
  if (platform === "ios") return `${IOS_SCHEME[app]}${query}`;
  return link;
}

/** iPadOS reports itself as a Mac, so touch points tell them apart. */
export function platformOf(userAgent: string, maxTouchPoints = 0): Platform {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1)) return "ios";
  return "other";
}

/** "₹800" */
export function rupees(pricePaise: number): string {
  return `₹${(pricePaise / 100).toLocaleString("en-IN")}`;
}
