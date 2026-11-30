import type { Stamp } from "@/lib/profile/server";

const TILTS = [-8, 6, -3, 10, -11, 4, -6, 12];

/** Standing as passport stamps: one per community, round, tilted, slightly overlapping. */
export function Stamps({ stamps }: { stamps: Stamp[] }) {
  return (
    <ul aria-label="Stamps" className="flex flex-wrap gap-y-3 pl-3">
      {stamps.map((s, i) => (
        <li
          key={s.communityId}
          className="-ml-3 flex h-[132px] w-[132px] shrink-0 flex-col items-center justify-center gap-1 rounded-full border-[3px] border-mint bg-night px-3 text-center text-mint"
          style={{ transform: `rotate(${TILTS[i % TILTS.length]}deg)` }}
        >
          <span className="line-clamp-3 hyphens-auto break-words text-[15px] font-bold leading-tight">{s.communityName}</span>
          {s.streak > 0 ? <span className="text-[15px] font-semibold">Streak {s.streak}</span> : null}
          {s.isRegular ? (
            <span className="rounded-full bg-mint px-2 text-[15px] font-bold text-night">Regular</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
