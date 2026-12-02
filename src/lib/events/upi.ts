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

/** "₹800" */
export function rupees(pricePaise: number): string {
  return `₹${(pricePaise / 100).toLocaleString("en-IN")}`;
}
