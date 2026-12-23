"use client";

import { useState } from "react";
import { INTERESTS_MAX, PROFESSION_MAX, clip, type ProfileErrors } from "@/lib/profile/rules";
import type { Interest } from "@/lib/profile/server";
import { Field, FieldError, Optional, describe, inputClass, labelClass, useReady } from "./fields";

/**
 * The birthday as typed. The browser reports a half-typed or impossible date (31 Feb) as empty,
 * so ask it which one it was. The input has no name, so the date can never end up in a URL.
 */
export function readBirthday(form: HTMLFormElement): string {
  const input = form.querySelector<HTMLInputElement>("#birthday")!;
  return input.validity.badInput ? "incomplete" : input.value;
}

/** "About you": birthday, what you do, what you're into. In first run, Edit and the one-time ask. */
export function DetailsFields({
  birthDate,
  onBirthday,
  profession,
  onProfession,
  options,
  interests,
  onInterests,
  errors,
}: {
  birthDate: string;
  /** The date itself is read on save (readBirthday). */
  onBirthday: () => void;
  profession: string;
  onProfession: (v: string) => void;
  options: Interest[];
  interests: string[];
  onInterests: (v: string[]) => void;
  errors: ProfileErrors;
}) {
  const [full, setFull] = useState(false);
  const ready = useReady();

  function toggle(slug: string) {
    const on = interests.includes(slug);
    if (!on && interests.length >= INTERESTS_MAX) return setFull(true);
    setFull(false);
    onInterests(on ? interests.filter((s) => s !== slug) : [...interests, slug]);
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        {/* Side by side; the widths are in em, so they stack when text is larger. */}
        <div className="flex flex-wrap gap-x-3 gap-y-5">
          <Field field="birthday" label="Birthday" errors={errors} className="flex-[4_1_9.6em] text-[15px]">
            <input
              id="birthday"
              type="date"
              autoComplete="bday"
              defaultValue={birthDate}
              onChange={onBirthday}
              {...describe("birthday", errors, "birthday-hint")}
              className={`${inputClass} date-input min-h-[56px] !px-3.5 !text-[16px]`}
            />
            <p id="birthday-hint" className="text-[15px] text-moon-muted">
              Kept private.
            </p>
          </Field>
          <Field
            field="profession"
            label={
              <>
                What you do <Optional />
              </>
            }
            errors={errors}
            className="flex-[6_1_10.2em] text-[15px]"
          >
            <input
              id="profession"
              type="text"
              autoComplete="organization-title"
              value={profession}
              onChange={(e) => onProfession(clip(e.target.value, PROFESSION_MAX))}
              {...describe("profession", errors)}
              className={`${inputClass} min-h-[56px] !px-4`}
            />
          </Field>
        </div>
      </div>

      <fieldset id="interests" data-field {...describe("interests", errors)} className="min-w-0">
        <legend className={`${labelClass} mb-3`}>
          What you&apos;re into <span className="font-medium">(1 to {INTERESTS_MAX})</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {options.map(({ slug, label }) => {
            const on = interests.includes(slug);
            return (
              <button
                key={slug}
                type="button"
                aria-pressed={on}
                disabled={!ready}
                onClick={() => toggle(slug)}
                className={`focus-ring relative min-h-[44px] rounded-[22px] border-2 px-4 text-[15px] font-semibold ${
                  on ? "border-sun bg-sun text-ink-on-sun" : "border-edge text-moon"
                }`}
              >
                {label}
                {on ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="absolute -right-1 -top-1.5 h-5 w-5 rounded-full bg-night"
                  >
                    <path d="M5.5 10.5l3 3 6-7" fill="none" stroke="#FBE47A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-col gap-2">
          <p role="status" className="text-[15px] font-semibold text-sun empty:hidden">
            {full ? `That's ${INTERESTS_MAX}. Take one off to swap it.` : ""}
          </p>
          <FieldError field="interests" errors={errors} />
        </div>
      </fieldset>
    </div>
  );
}
