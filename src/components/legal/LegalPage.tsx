import Link from "next/link";

/** Shared frame for /privacy and /terms: one readable column on Night, no client JS. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[40rem] px-4 pb-16 pt-12 text-[17px] leading-[1.6] text-moon sm:pt-16">
      <h1 className="display text-[56px] sm:text-[72px]">{title}</h1>
      <div className="mt-8 flex flex-col gap-4">{children}</div>
      <nav aria-label="Legal" className="mt-12 flex flex-wrap gap-x-6 gap-y-2 text-[15px] font-semibold">
        <Link href="/privacy" className="focus-ring inline-flex min-h-[44px] items-center text-moon-muted hover:text-moon">
          Privacy
        </Link>
        <Link href="/terms" className="focus-ring inline-flex min-h-[44px] items-center text-moon-muted hover:text-moon">
          Terms
        </Link>
      </nav>
    </main>
  );
}

export function LegalSection({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 flex flex-col gap-3">
      <h2 className="text-[20px] font-bold text-moon">{heading}</h2>
      {children}
    </section>
  );
}

export function LegalList({ children }: { children: React.ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-moon-muted">{children}</ul>;
}

export function LegalPlaceholder({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-sun">{children}</span>;
}

/** Sign-in and welcome: the one-line agreement with links to the two notices. */
export function LegalAgreement({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[15px] text-moon-muted ${className}`}>
      By continuing you agree to our{" "}
      <Link href="/terms" className="focus-ring py-3 font-semibold text-moon underline underline-offset-4">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="focus-ring py-3 font-semibold text-moon underline underline-offset-4">
        Privacy
      </Link>{" "}
      notice.
    </p>
  );
}
