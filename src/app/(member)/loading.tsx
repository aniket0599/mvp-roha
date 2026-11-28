export default function Loading() {
  return (
    <section aria-busy="true" className="flex min-h-[calc(100dvh-theme(spacing.nav))] flex-col justify-end px-5 pb-10 pt-16">
      <span className="sr-only">Loading</span>
      <div className="h-[64px] w-3/5 rounded-full bg-night-raised motion-safe:animate-pulse" />
      <div className="mt-5 h-[18px] w-2/5 rounded-full bg-night-raised motion-safe:animate-pulse" />
    </section>
  );
}
