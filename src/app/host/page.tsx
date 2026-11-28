import { requireHost } from "@/lib/auth";

export const metadata = { title: "Host · huco" };
export const dynamic = "force-dynamic";

// Placeholder: the host app is built in sprint 02.
export default async function HostHome() {
  const host = await requireHost();
  return (
    <main className="mx-auto flex min-h-dvh max-w-[960px] flex-col justify-end px-6 pb-16">
      <h1 className="display text-[96px]">{host.name ? `${host.name}'s events` : "Your events"}</h1>
      <p className="mt-5 text-[17px] font-medium text-moon-muted">Your first event goes here.</p>
    </main>
  );
}
