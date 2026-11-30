/** A person's photo, or the first letter of their name on a Sun circle. */
export function Avatar({ name, url, size }: { name: string; url: string | null; size: number }) {
  const initial = [...(name.trim() || "?")][0].toUpperCase();
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- signed, expiring Storage URL
    <img
      src={url}
      alt={name.trim() || "Your photo"}
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <div
      role="img"
      aria-label={name.trim() || "No photo yet"}
      className="display flex shrink-0 items-center justify-center rounded-full bg-sun text-ink-on-sun"
      style={{ width: size, height: size, fontSize: size * 0.5 }}
    >
      {initial}
    </div>
  );
}
