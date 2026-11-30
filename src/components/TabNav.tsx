"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { track } from "@/lib/analytics/client";

const TABS = [
  { href: "/events", label: "Events" },
  { href: "/waves", label: "Waves" },
  { href: "/you", label: "You" },
] as const;

/** Floating Moon pill with three tabs; the active tab is a Night pill. */
export function TabNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-[calc(16px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4"
    >
      <ul className="flex gap-1 rounded-full bg-moon p-1.5 shadow-[0_12px_32px_rgba(10,6,24,0.55)]">
        {TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (!active) track("tab_switched", { tab: tab.label.toLowerCase(), from: pathname });
                }}
                className={`flex min-h-[52px] min-w-[92px] items-center justify-center rounded-full px-5 text-[16px] font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-deep-lilac ${
                  active ? "bg-night text-moon" : "text-deep-lilac hover:bg-lilac/40"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
