import { safeNext } from "@/lib/routes";
import { emailSignInEnabled } from "@/lib/flags";
import { PageViewTracker } from "@/components/PageViewTracker";
import { EmailLinkForm } from "./EmailLinkForm";
import { LegalAgreement } from "@/components/legal/LegalPage";
import { GoogleButton } from "./GoogleButton";

export const metadata = { title: "Sign in · huco" };
export const dynamic = "force-dynamic";

const MESSAGES: Record<string, string> = {
  link: "That link has expired or was already used. Send a new one.",
  linkGoogleOnly: "That link has expired or was already used. Sign in with Google.",
  google: "Google sign-in didn't finish. Try again.",
  adult: "huco is for people 18 and over.",
};

export default function SignInPage({ searchParams }: { searchParams: { next?: string; error?: string } }) {
  const next = safeNext(searchParams.next);
  const email = emailSignInEnabled();
  const key = searchParams.error === "link" && !email ? "linkGoogleOnly" : searchParams.error;
  const message = key ? MESSAGES[key] : undefined;

  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-end gap-10 px-5 pb-12 pt-16">
      <div>
        <h1>
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG wordmark */}
          <img src="/brand/huco-wordmark-lilac.svg" alt="huco" width={260} height={100} className="h-auto w-[260px]" />
        </h1>
        <p className="mt-6 text-[17px] font-medium text-moon-muted">Small events, the same faces, real friends.</p>
      </div>
      <div className="flex flex-col gap-3">
        {message && !email ? (
          <p role="alert" className="mb-2 text-[17px] font-semibold text-sun">
            {message}
          </p>
        ) : null}
        <GoogleButton next={next} />
        <LegalAgreement className="px-6 text-center" />
        {email ? <EmailLinkForm next={next} linkError={message} /> : null}
      </div>
      <PageViewTracker />
    </main>
  );
}
