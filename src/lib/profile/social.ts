/**
 * Social links (private: only the member, huco and hosts of events they requested see them).
 * People paste anything: "@maya.k", "instagram.com/maya.k/", "linkedin.com/in/maya-k/",
 * "https://in.linkedin.com/in/maya-k?utm=x". Stored forms match the database checks:
 * an Instagram handle, and https://www.linkedin.com/in/<slug>.
 */

const HANDLE = /^[a-z0-9._]{1,30}$/;
const LINKEDIN_SLUG = /^[A-Za-z0-9_%-]{2,100}$/;

/** A handle, null when empty, or "invalid". */
export function normalizeInstagram(raw: string): string | null | "invalid" {
  let s = raw.trim();
  if (!s) return null;
  s = s.replace(/^https?:\/\//i, "").replace(/^(www\.|m\.)/i, "");
  if (/^instagram\.com\//i.test(s)) s = s.replace(/^instagram\.com\//i, "");
  s = s.replace(/^@/, "").split(/[/?#]/)[0].toLowerCase();
  return HANDLE.test(s) && !/^\.|\.$|\.\./.test(s) ? s : "invalid";
}

/** A canonical profile URL, null when empty, or "invalid". */
export function normalizeLinkedin(raw: string): string | null | "invalid" {
  const s = raw.trim();
  if (!s) return null;
  const m = s.match(/^(?:https?:\/\/)?(?:[a-z]{2,3}\.|www\.)?linkedin\.com\/in\/([^/?#\s]+)\/?(?:[?#].*)?$/i);
  if (!m || !LINKEDIN_SLUG.test(m[1])) return "invalid";
  return `https://www.linkedin.com/in/${m[1]}`;
}

export const instagramUrl = (handle: string) => `https://instagram.com/${handle}`;
