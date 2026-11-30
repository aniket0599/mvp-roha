import Link from "next/link";

export const metadata = { title: "Not found · huco" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-end px-5 pb-16">
      <h1 className="display text-[76px]">Wrong door.</h1>
      <Link href="/events" className="pill-button mt-8 self-start bg-moon text-deep-lilac">
        Go to Events
      </Link>
    </main>
  );
}
