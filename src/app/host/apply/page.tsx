import Link from "next/link";

export const metadata = { title: "Host on huco" };

// Placeholder: the request-to-host form is sprint 02.
export default function HostApply() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-end px-5 pb-16">
      <h1 className="display text-[96px]">Want to host?</h1>
      <p className="mt-5 text-[17px] font-medium text-moon-muted">Hosting opens to new people soon.</p>
      <Link href="/events" className="pill-button mt-8 self-start bg-moon text-deep-lilac">
        Back to Events
      </Link>
    </main>
  );
}
