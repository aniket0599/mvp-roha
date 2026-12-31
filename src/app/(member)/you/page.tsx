import Link from "next/link";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import {
  CARD_PARTS,
  getMyDetails,
  getMyProfile,
  getMyStamps,
  missingFromCard,
  toPersonCard,
} from "@/lib/profile/server";
import { DiscoverableSwitch } from "@/components/profile/DiscoverableSwitch";
import { PersonCard } from "@/components/profile/PersonCard";
import { Stamps } from "@/components/profile/Stamps";

export const metadata = { title: "You · huco" };
export const dynamic = "force-dynamic";

/** "4/5", and a link to each thing the card still needs. */
function CardProgress({ missing }: { missing: ReturnType<typeof missingFromCard> }) {
  const one = missing.length === 1 ? missing[0] : null;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <p className="display text-[64px] leading-[0.8] text-sun">
          <span aria-hidden="true">{`${CARD_PARTS - missing.length}/${CARD_PARTS}`}</span>
          <span className="sr-only">{`${CARD_PARTS - missing.length} of ${CARD_PARTS} done`}</span>
        </p>
        <p className="min-w-0 flex-1 text-[16px] font-semibold leading-snug text-moon">
          {one ? `Add ${one.what} to finish your card` : missing.length > 0 ? "Finish your card" : "Your card is finished"}
        </p>
        {one ? (
          <Link
            href={`/you/edit#${one.field}`}
            aria-label={`Add ${one.what}`}
            className="focus-ring flex min-h-[44px] items-center rounded-full bg-moon px-[18px] text-[15px] font-bold text-deep-lilac"
          >
            Add
          </Link>
        ) : null}
      </div>
      {missing.length > 1 ? (
        <ul className="flex flex-wrap gap-2">
          {missing.map(({ field, what }) => (
            <li key={field}>
              <Link
                href={`/you/edit#${field}`}
                className="focus-ring flex min-h-[44px] items-center rounded-full bg-moon px-[18px] text-[15px] font-bold text-deep-lilac"
              >
                {`Add ${what}`}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** You: your card as others see it, what it still needs, then your standing. */
export default async function YouPage() {
  const supabase = createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/you");
  const [profile, details, stamps] = await Promise.all([
    getMyProfile(supabase, user.id),
    getMyDetails(supabase, user.id),
    getMyStamps(supabase, user.id),
  ]);
  if (!profile) redirect("/welcome?next=/you");
  const showUps = stamps.reduce((sum, s) => sum + s.showUps, 0);
  const card = toPersonCard(profile, details, showUps);

  return (
    <section className="flex flex-col gap-10 px-5 pb-10 pt-12">
      <div className="flex flex-col gap-5">
        <h1 className="display text-[52px] [text-wrap:balance]">How people see you.</h1>
        <PersonCard person={card} />
        <CardProgress missing={missingFromCard(card)} />
        <DiscoverableSwitch initial={details.discoverable} />
      </div>

      {showUps > 0 ? (
        <div className="flex flex-col gap-6">
          <p className="flex items-baseline gap-3">
            <span className="display text-[150px] leading-[0.8] text-sun">{showUps}</span>
            <span className="text-[17px] font-semibold text-moon-muted">{showUps === 1 ? "show-up" : "show-ups"}</span>
          </p>
          <Stamps stamps={stamps} />
        </div>
      ) : (
        <div className="flex flex-col items-start gap-6">
          {/* The loud thing for a new member: the stamp they haven't earned yet. */}
          <div
            aria-hidden="true"
            className="flex h-[200px] w-[200px] rotate-[-8deg] items-center justify-center rounded-full border-[3px] border-dashed border-mint"
          >
            <span className="display text-[64px] text-mint">Soon</span>
          </div>
          <p className="text-[17px] font-medium text-moon-muted">Your first stamp comes the morning after your first event.</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Link href="/you/edit" className="pill-button border-2 border-moon-muted text-moon">
          Edit profile
        </Link>
        <form action="/auth/sign-out" method="post">
          <button type="submit" className="focus-ring min-h-[48px] rounded-full px-4 text-[17px] font-semibold text-moon-muted">
            Sign out
          </button>
        </form>
      </div>
    </section>
  );
}
