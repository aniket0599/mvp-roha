import type { PersonCardData } from "@/lib/profile/server";

/**
 * A person as others see them: on You now, and full screen in People (sprint 08).
 * Empty fields leave nothing behind. It's given an age, never a birthday.
 */
export function PersonCard({ person }: { person: PersonCardData }) {
  const { name, age, profession, hook, bio, weekends, photoUrl, interests, prompt, showUps } = person;
  return (
    <article className="overflow-hidden rounded-poster bg-night-raised [overflow-wrap:anywhere]">
      <div className={`relative flex min-h-[250px] flex-col justify-end ${photoUrl ? "" : "bg-deep-lilac"}`}>
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed, expiring Storage URL
          <img src={photoUrl} alt={name} className="absolute inset-0 h-full w-full object-cover object-[50%_30%]" />
        ) : (
          <div role="img" aria-label={`${name}, no photo yet`} className="flex flex-1 items-center justify-center pt-4">
            <span aria-hidden="true" className="display text-[180px] text-lilac">
              {[...name][0]?.toUpperCase()}
            </span>
          </div>
        )}
        {/* The poster scrim, as tall as the text it sits behind. */}
        <div className={`relative bg-gradient-to-t from-night via-night/80 to-transparent px-[18px] pb-4 ${photoUrl ? "pt-16" : "pt-5"}`}>
          <h2 className="display text-[40px] text-moon">{age === null ? name : `${name}, ${age}`}</h2>
          {profession ? <p className="mt-1.5 text-[15px] font-semibold text-moon-muted">{profession}</p> : null}
          {showUps > 0 ? (
            <p className="mt-2.5 inline-block rounded-full bg-moon px-3.5 py-1 text-[15px] font-bold text-deep-lilac">
              {showUps === 1 ? "1 show-up" : `${showUps} show-ups`}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-col gap-4 px-[18px] pb-5 pt-4">
        {hook ? <p className="text-[17px] font-semibold leading-snug text-moon">{hook}</p> : null}
        {interests.length > 0 ? (
          <ul aria-label="Into" className="flex flex-wrap gap-2">
            {interests.map((i) => (
              <li key={i.slug} className="rounded-[17px] bg-night px-3.5 py-1.5 text-[14px] font-semibold text-moon">
                {i.label}
              </li>
            ))}
          </ul>
        ) : null}
        {prompt ? (
          <div>
            <p className="text-[15px] text-moon-muted">{prompt.text}</p>
            <p className="text-[17px] font-semibold leading-snug text-moon">{prompt.answer}</p>
          </div>
        ) : null}
        {bio ? <p className="whitespace-pre-line text-[15px] leading-normal text-moon">{bio}</p> : null}
        {weekends ? <p className="text-[15px] text-moon-muted">Find me on weekends: {weekends}</p> : null}
      </div>
    </article>
  );
}
