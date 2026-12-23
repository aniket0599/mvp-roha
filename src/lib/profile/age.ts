import { INDIA_TZ } from "@/lib/events/time";

/** Ages by the date in India, whatever the server's or phone's clock zone. Same rule as private.age_on. */

/** Today in India, as YYYY-MM-DD. */
export function indiaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: INDIA_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Whole years on `today`. A 29 Feb birthday counts from 1 Mar in ordinary years. */
export function ageOn(birth: string, today: string): number {
  const [by, bm, bd] = birth.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** What's wrong with a birthday, or null when it's fine. */
export function birthdayProblem(value: string, today: string = indiaToday()): string | null {
  if (!value) return "Add your birthday.";
  if (!isRealDate(value)) return "That date isn't complete or doesn't exist.";
  if (value > today) return "That date hasn't happened yet. Check the year.";
  const age = ageOn(value, today);
  if (age < 18) return "huco is for people 18 and over. We'd love to see you then.";
  if (age >= 100) return "That's over 100 years ago. Check the year.";
  return null;
}
