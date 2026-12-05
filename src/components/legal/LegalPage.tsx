import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";

export type LegalSectionDef = { id: string; heading: string; body: ReactNode };

/**
 * /privacy and /terms: one readable column on Night, the wordmark home, the date, a Lilac
 * "In plain words" card (the page's one loud thing), contents with anchors, then sections.
 * Legal pages are the one place long text is allowed. Prints on white.
 */
export function LegalDocument({
  title,
  updated,
  summary,
  sections,
}: {
  title: string;
  updated: string;
  summary: ReactNode[];
  sections: LegalSectionDef[];
}) {
  return (
    <div className="legal-doc mx-auto flex min-h-dvh w-full max-w-[680px] flex-col px-4 sm:px-6">
      <header className="pt-8">
        <Link href="/" className="focus-ring inline-flex min-h-[44px] items-center rounded-[8px]">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG wordmark */}
          <img src="/brand/huco-wordmark-lilac.svg" alt="huco home" width={104} height={40} className="h-auto w-[104px]" />
        </Link>
      </header>

      <main id="main" className="flex-1 pb-16 pt-10 text-[18px] leading-[1.65] text-moon">
        <h1 className="display text-[64px] sm:text-[88px]">{title}</h1>
        <p className="mt-4 text-[16px] font-medium text-moon-muted">Last updated {updated}</p>

        <section aria-labelledby="plain-words" className="legal-card mt-10 rounded-poster bg-lilac p-6 text-deep-lilac sm:p-8">
          <h2 id="plain-words" className="display text-[36px]">
            In plain words
          </h2>
          <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-[17px] font-medium leading-[1.55] marker:text-deep-lilac">
            {summary.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>

        <nav aria-labelledby="contents" className="legal-toc mt-12">
          <h2 id="contents" className="text-[16px] font-bold text-moon-muted">
            Contents
          </h2>
          <ol className="mt-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="focus-ring flex min-h-[44px] items-center rounded-[8px] text-[16px] font-semibold text-moon underline decoration-moon-muted underline-offset-4 hover:decoration-moon"
                >
                  {s.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="mt-14 scroll-mt-6">
            <h2 id={`${s.id}-h`} className="display text-[40px] sm:text-[48px]">
              {s.heading}
            </h2>
            <div className="legal-body mt-5 flex flex-col gap-4">{s.body}</div>
          </section>
        ))}
      </main>

      <SiteFooter />
    </div>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-moon-muted">{children}</ul>;
}

/** Links inside legal text take the surrounding colour (Moon on Night, Deep lilac on the Lilac card). */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="focus-ring rounded-[4px] font-semibold text-current underline underline-offset-4">
      {children}
    </a>
  );
}

/** Sign-in and welcome: the one-line agreement with links to the two notices. */
export function LegalAgreement({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[15px] text-moon-muted ${className}`}>
      By continuing, you agree to our{" "}
      <Link href="/terms" className="focus-ring py-3 font-semibold text-moon underline underline-offset-4">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="focus-ring py-3 font-semibold text-moon underline underline-offset-4">
        Privacy notice
      </Link>
      .
    </p>
  );
}
