"use client";

export default function RootError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-end px-5 pb-16">
      <h1 className="display text-[76px]">That didn&apos;t load.</h1>
      <button type="button" onClick={reset} className="pill-button mt-8 self-start bg-moon text-deep-lilac">
        Try again
      </button>
    </main>
  );
}
