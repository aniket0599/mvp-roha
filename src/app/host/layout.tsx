/** The host app: laptop-friendly, same Night background and type. */
export default function HostLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto min-h-dvh max-w-[960px] px-5 pb-16 pt-8 md:px-8">{children}</div>;
}
