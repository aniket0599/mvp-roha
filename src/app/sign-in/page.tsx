import { safeNext } from "@/lib/routes";
import { publicSupabaseEnv } from "@/lib/supabase/env";
import { PageViewTracker } from "@/components/PageViewTracker";
import { EmailLinkForm } from "./EmailLinkForm";
import { GoogleButton } from "./GoogleButton";

export const metadata = { title: "Sign in · huco" };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  link: "That link has expired or was already used. Send a new one.",
  google: "Google sign-in didn't work. Try again or use your email.",
};

/** Is Google enabled on this Supabase project? Hidden when not, so the button never dead-ends. */
async function googleEnabled(): Promise<boolean> {
  try {
    const { url, anonKey } = publicSupabaseEnv();
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    const settings = (await res.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}

// Minimal sign-in for sprint 00. The designed screen and 18+ step are sprint 01.
export default async function SignInPage({ searchParams }: { searchParams: { next?: string; error?: string } }) {
  const next = safeNext(searchParams.next);
  const error = searchParams.error ? ERRORS[searchParams.error] : undefined;
  const google = await googleEnabled();

  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-end gap-10 px-5 pb-12 pt-16">
      <h1 className="display text-[120px] text-sun">huco</h1>
      <div className="flex flex-col gap-3">
        {google ? <GoogleButton next={next} /> : null}
        <EmailLinkForm next={next} linkError={error} />
      </div>
      <PageViewTracker />
    </main>
  );
}
