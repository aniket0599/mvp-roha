import { TabNav } from "@/components/TabNav";
import { PageViewTracker } from "@/components/PageViewTracker";

/** Member app: signed-in only (middleware), floating three-tab nav. */
export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto min-h-dvh max-w-[480px] pb-nav">{children}</main>
      <TabNav />
      <PageViewTracker />
    </>
  );
}
