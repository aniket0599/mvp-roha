/** India time, whatever the browser's or server's time zone (Vercel runs in UTC). */
export const INDIA_TZ = "Asia/Kolkata";

const parts = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: INDIA_TZ, ...options }).format(new Date(iso));

/** "Fri 12 Dec" */
export function formatDay(iso: string): string {
  return parts(iso, { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
}

/** "7:30 pm" */
export function formatTime(iso: string): string {
  return parts(iso, { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase().replace(/\s+/g, " ");
}

/** "12 Dec" */
export function formatShortDate(iso: string): string {
  return parts(iso, { day: "numeric", month: "short" });
}

/** The date and time fields of the form ("2026-12-12", "19:30") for an instant, in India time. */
export function toIndiaInputs(iso: string): { date: string; time: string } {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: INDIA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => f.find((p) => p.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/** The instant for a date and time typed in India time (India has no daylight saving). */
export function fromIndiaInputs(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const instant = new Date(`${date}T${time}:00+05:30`);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}
