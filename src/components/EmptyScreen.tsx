/** A tab's empty state: one condensed headline and at most one short line. */
export function EmptyScreen({ title, line, children }: { title: string; line?: string; children?: React.ReactNode }) {
  return (
    <section className="flex min-h-[calc(100dvh-theme(spacing.nav))] flex-col justify-end px-5 pb-10 pt-16">
      <h1 className="display text-[76px] text-moon">{title}</h1>
      {line ? <p className="mt-5 max-w-[30ch] text-[17px] font-medium text-moon-muted">{line}</p> : null}
      {children}
    </section>
  );
}
