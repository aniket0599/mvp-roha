"use client";

import { useState } from "react";
import { setDiscoverable } from "@/lib/profile/actions";

/** "Show me in People". Moves at once; goes back and says so if it didn't save. */
export function DiscoverableSwitch({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    if (saving) return;
    const next = !on;
    setOn(next);
    setSaving(true);
    setFailed(false);
    const result = await setDiscoverable(next).catch(() => null);
    setSaving(false);
    if (result?.status === "ok") return;
    if (result?.status === "signed-out") return window.location.assign("/sign-in?next=/you");
    setOn(!next);
    setFailed(true);
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-busy={saving}
        aria-labelledby="discoverable-label"
        aria-describedby="discoverable-hint"
        onClick={toggle}
        className="focus-ring flex min-h-[56px] w-full items-center justify-between gap-4 rounded-[20px] text-left"
      >
        <span className="min-w-0">
          <span id="discoverable-label" className="block text-[17px] font-semibold text-moon">
            Show me in People
          </span>
          <span id="discoverable-hint" className="block text-[15px] text-moon-muted">
            People opens soon.
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`flex h-8 w-[52px] shrink-0 items-center rounded-full border-2 px-0.5 transition-colors ${
            on ? "justify-end border-mint bg-mint" : "justify-start border-moon-muted"
          }`}
        >
          <span className={`h-6 w-6 rounded-full ${on ? "bg-night" : "bg-moon-muted"}`} />
        </span>
      </button>
      {failed ? (
        <p role="alert" className="text-[15px] font-semibold text-sun">
          That didn&apos;t save. Try again.
        </p>
      ) : null}
    </div>
  );
}
