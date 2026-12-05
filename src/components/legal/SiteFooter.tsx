import Link from "next/link";

const linkClass =
  "focus-ring inline-flex min-h-[44px] items-center rounded-[8px] font-semibold text-moon-muted underline-offset-4 hover:text-moon hover:underline";

/** Public pages (home, privacy, terms): the legal links and how to reach huco. */
export function SiteFooter() {
  return (
    <footer className="site-footer flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-night-raised py-6 text-[15px]">
      <Link href="/privacy" className={linkClass}>
        Privacy
      </Link>
      <Link href="/terms" className={linkClass}>
        Terms
      </Link>
      <a href="mailto:hello@huco.space" className={linkClass}>
        hello@huco.space
      </a>
      <p className="text-moon-muted">© 2026 huco</p>
    </footer>
  );
}
