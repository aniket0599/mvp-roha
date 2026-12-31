"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";

interface Tally {
  came: ReadonlySet<string>;
  /** Marks or unmarks one guest. Resolves to a message when it didn't save. */
  mark: (requestId: string, came: boolean) => Promise<string | null>;
}
const TallyContext = createContext<Tally | null>(null);

function useTally(): Tally {
  const tally = useContext(TallyContext);
  if (!tally) throw new Error("CameCount and CameButton go inside CameProvider");
  return tally;
}

/**
 * Kept outside the component, because a save outlives the page it was tapped on. A host who
 * leaves and comes back may get a copy of the page from before it, so once this tab has saved
 * anything, arriving asks for the marks again.
 */
const inFlight = new Set<Promise<unknown>>();
let savedInThisTab = false;

/** The marks as they are now, or null when they can't be read. */
async function load(eventId: string): Promise<string[] | null> {
  try {
    const response = await fetch(`/api/came?event=${eventId}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    const body = response.ok ? ((await response.json()) as { came?: unknown }) : null;
    return Array.isArray(body?.came) ? (body.came as string[]) : null;
  } catch {
    return null;
  }
}

/** Saves one mark. `keepalive` lets it finish even if the host leaves the page straight after. */
async function save(requestId: string, came: boolean): Promise<string | null> {
  try {
    const response = await fetch("/api/came", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, came }),
      keepalive: true,
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return null;
    return response.status === 401 ? "That didn't save. You're signed out: sign in and try again." : "That didn't save. Try again.";
  } catch {
    return "That didn't save. Check your connection and try again.";
  }
}

/**
 * Who came, shared by the count and every button, so they always agree.
 *
 * Never `router.refresh()` here: when that request fails, Next.js loads the whole page instead,
 * and a host whose signal dropped loses the list and any message on it.
 */
export function CameProvider({ eventId, initial, children }: { eventId: string; initial: string[]; children: React.ReactNode }) {
  const [came, setCame] = useState<ReadonlySet<string>>(() => new Set(initial));
  const saving = useRef(0);
  const taps = useRef(0);
  const mounted = useRef(false);
  /** The marks on screen may be old, and haven't been read again yet. */
  const stale = useRef(false);

  /** Reads the marks again. A tap meanwhile makes the answer old, so the last tap asks again. */
  async function sync() {
    stale.current = true;
    await Promise.all(inFlight);
    if (!mounted.current || saving.current > 0) return;
    const at = taps.current;
    const marks = await load(eventId);
    if (!mounted.current || !marks || at !== taps.current) return;
    stale.current = false;
    setCame(new Set(marks));
  }

  // The page's own answer changes when something else on it is saved, and may be older than a tap.
  const latest = [...initial].sort().join();
  const shown = useRef(latest);
  useEffect(() => {
    mounted.current = true;
    if (savedInThisTab || inFlight.size > 0 || shown.current !== latest) void sync();
    shown.current = latest;
    return () => {
      mounted.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on arriving, and when the answer changes
  }, [latest]);

  const set = (id: string, on: boolean) =>
    setCame((now) => {
      const next = new Set(now);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  async function mark(id: string, on: boolean) {
    taps.current += 1;
    saving.current += 1;
    set(id, on);
    const request = save(id, on);
    inFlight.add(request);
    const problem = await request;
    inFlight.delete(request);
    if (problem) set(id, !on);
    else savedInThisTab = true;
    saving.current -= 1;
    if (saving.current === 0 && stale.current) void sync();
    return problem;
  }

  return <TallyContext.Provider value={{ came, mark }}>{children}</TallyContext.Provider>;
}

export function CameCount() {
  return (
    <h3 className="display text-[32px] text-moon">
      Came <span className="text-sun">{useTally().came.size}</span>
    </h3>
  );
}

/** The host's "Came" toggle for one guest. It changes at once, and goes back if the save fails. */
export function CameButton({ requestId, name }: { requestId: string; name: string }) {
  const { came, mark } = useTally();
  const on = came.has(requestId);
  const [problem, setProblem] = useState<{ message: string; wanted: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  // A second tap in the same frame arrives before React re-renders.
  const busy = useRef(false);

  async function toggle() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setProblem(null);
    const message = await mark(requestId, !on);
    if (message) setProblem({ message, wanted: !on });
    busy.current = false;
    setSaving(false);
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Came, ${name}`}
        aria-pressed={on}
        aria-busy={saving}
        onClick={toggle}
        className={`pill-button ml-auto shrink-0 self-center border-2 !px-4 ${on ? "border-mint bg-mint text-night" : "border-moon-muted text-moon"}`}
      >
        Came
        {/* Always there, so the row doesn't move under the next tap. */}
        <span aria-hidden="true" className={`ml-1.5 ${on ? "" : "invisible"}`}>✓</span>
      </button>
      {/* Gone once it turns out the save did arrive: "try again" would undo it. */}
      {problem && problem.wanted !== on ? (
        <p role="alert" className="basis-full text-[15px] font-semibold text-sun">
          {problem.message}
        </p>
      ) : null}
    </>
  );
}
