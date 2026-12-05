import Link from "next/link";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { SiteFooter } from "@/components/legal/SiteFooter";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "huco",
  description: "huco helps small groups of people in Gurugram meet in person, again and again.",
};

/**
 * The public front door: signed-out visitors (and Google's reviewers) see what huco is, how
 * to sign in, and the privacy and terms links. Members go straight to Events.
 */
export default async function Home() {
  const {
    data: { user },
  } = await createSessionClient().auth.getUser();
  if (user) redirect("/events");

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[680px] flex-col px-5">
      <main id="main" className="flex flex-1 flex-col justify-end gap-8 pb-12 pt-16">
        <h1>
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG wordmark */}
          <img src="/brand/huco-wordmark-lilac.svg" alt="huco" width={320} height={123} className="h-auto w-[260px] sm:w-[320px]" />
        </h1>
        <p className="text-[20px] font-medium leading-[1.45] text-moon">Small events, the same faces, real friends.</p>
        <Link href="/sign-in" className="pill-button min-h-[60px] w-full bg-sun text-ink-on-sun sm:w-auto sm:self-start sm:px-10">
          Sign in
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
