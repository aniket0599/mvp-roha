"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveProfile, type ProfileInput } from "@/lib/profile/actions";
import {
  BIO_MAX,
  HOOK_MAX,
  NAME_MAX,
  PITCH_EXAMPLES,
  STEP_FIELDS,
  WEEKENDS_MAX,
  clip,
  validateDetails,
  validateProfile,
  type ProfileErrors,
  type ProfileField,
} from "@/lib/profile/rules";
import type { Interest, Prompt } from "@/lib/profile/server";
import { DetailsFields, readBirthday } from "./DetailsFields";
import { Field, FieldError, Optional, describe, focusField, inputClass, useReady, useSave } from "./fields";
import { PhotoField } from "./PhotoField";
import { PromptField } from "./PromptField";

const STEP_TITLES = ["Who's coming?", "About you.", "A little more."];
const ALL_FIELDS = STEP_FIELDS.flat();

type Props = {
  /** "welcome" is first run, in three steps; "edit" is everything on one page. */
  mode: "welcome" | "edit";
  userId: string;
  next?: string;
  isHost: boolean;
  photoUrl: string | null;
  initial: ProfileInput;
  options: { interests: Interest[]; prompts: Prompt[] };
};

/** Nothing is saved until the last step, and then all of it or none. */
export function ProfileForm({ mode, userId, next = "/you", isHost, photoUrl, initial, options }: Props) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [values, setValues] = useState(initial);
  const [answers, setAnswers] = useState<Record<string, string>>({ [initial.promptId]: initial.answer });
  const [example, setExample] = useState(0);
  const [uploading, setUploading] = useState(false);
  const { saving, errors, setErrors, clear, save } = useSave();
  const ready = useReady();
  const steps = mode === "welcome";
  const [step, setStep] = useState(0);
  const furthest = useRef(0);
  const focusNext = useRef<ProfileField | null>(null);

  const set = <K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    const field = ALL_FIELDS.find((f) => f === key);
    if (field) clear(field);
  };

  // First run: each step is a history entry, so the browser's Back works like the Back button.
  useEffect(() => {
    if (!steps) return;
    window.history.replaceState({ ...window.history.state, step: 0 }, "");
    const onPop = (e: PopStateEvent) => {
      const to = e.state?.step;
      if (typeof to === "number" && to <= furthest.current) setStep(to);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [steps]);

  const shown = useRef(0);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo(0, 0);
    if (focusNext.current) focusField(focusNext.current);
    else title.current?.focus();
    focusNext.current = null;
  }, [step]);

  // Edit opened from a missing item on You ("/you/edit#bio").
  useEffect(() => {
    const field = ALL_FIELDS.find((f) => `#${f}` === window.location.hash);
    if (ready && !steps && field) focusField(field);
  }, [ready, steps]);

  // A new example pitch every few seconds while the field is empty (placeholder only).
  useEffect(() => {
    if (values.hook || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setExample((i) => (i + 1) % PITCH_EXAMPLES.length), 3500);
    return () => window.clearInterval(t);
  }, [values.hook]);

  /** Shows errors and moves to the first one, opening the step that holds it. */
  function showErrors(found: ProfileErrors) {
    setErrors(found);
    const first = ALL_FIELDS.find((f) => found[f]);
    if (!first) return;
    const at = STEP_FIELDS.findIndex((fields) => fields.includes(first));
    if (steps && at !== step) {
      focusNext.current = first;
      window.history.go(at - step);
    } else requestAnimationFrame(() => focusField(first));
  }

  /** The prompt on screen, or, when that one is blank, the one that has an answer: looking at the other never deletes it. */
  function chosenAnswer() {
    const filled = [values.promptId, ...Object.keys(answers)].find((id) => answers[id]?.trim());
    return { promptId: filled ?? values.promptId, answer: filled ? answers[filled] : "" };
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || uploading || !form.current) return;
    const input = { ...values, birthDate: readBirthday(form.current), ...chosenAnswer() };
    const found = { ...validateProfile(input).errors, ...validateDetails(input).errors };
    const last = !steps || step === STEP_FIELDS.length - 1;
    const here = last ? found : Object.fromEntries(STEP_FIELDS[step].flatMap((f) => (found[f] ? [[f, found[f]]] : [])));
    if (Object.keys(here).length > 0) return showErrors(here);
    setErrors({});
    if (!last) {
      furthest.current = Math.max(furthest.current, step + 1);
      window.history.pushState({ ...window.history.state, step: step + 1 }, "");
      return setStep(step + 1);
    }
    void save(
      () => saveProfile(input),
      () => (steps ? window.location.replace(next) : router.push(next)),
      showErrors,
    );
  }

  const section = (i: number) => (steps && step !== i ? "hidden" : "flex flex-col gap-6");
  const label = steps && step < STEP_FIELDS.length - 1 ? "Next" : steps ? "Done" : "Save changes";

  return (
    <form ref={form} onSubmit={submit} noValidate aria-busy={saving} className="flex flex-1 flex-col gap-8">
      {steps ? (
        <div className="flex flex-col gap-6">
          <div className="flex min-h-[44px] items-center justify-between">
            <div role="img" aria-label={`Step ${step + 1} of ${STEP_FIELDS.length}`} className="flex gap-1.5">
              {STEP_FIELDS.map((_, i) => (
                <span key={i} className={`h-1.5 w-7 rounded-full ${i < step ? "bg-mint" : i === step ? "bg-sun" : "bg-edge"}`} />
              ))}
            </div>
            {step > 0 ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => window.history.back()}
                className="focus-ring min-h-[44px] rounded-full px-3 text-[17px] font-semibold text-moon-muted"
              >
                Back
              </button>
            ) : null}
          </div>
          <h1 ref={title} tabIndex={-1} className="display text-[64px] outline-none">
            {STEP_TITLES[step]}
          </h1>
        </div>
      ) : null}

      <div className={section(0)}>
        <PhotoField
          userId={userId}
          name={values.name}
          initialUrl={photoUrl}
          onPath={(path) => set("photoPath", path)}
          uploading={uploading}
          onUploading={setUploading}
          errors={errors}
        />
        <Field field="name" label="First name" errors={errors}>
          <input
            id="name"
            type="text"
            autoComplete="given-name"
            value={values.name}
            onChange={(e) => set("name", clip(e.target.value, NAME_MAX))}
            {...describe("name", errors)}
            className={`${inputClass} min-h-[56px]`}
          />
        </Field>
        <Field field="hook" label="Your one-line pitch" errors={errors}>
          <p id="hook-hint" className="text-[15px] text-moon-muted">
            Imagine you&apos;re being introduced to the table. Pitch yourself in one line.
          </p>
          <textarea
            id="hook"
            rows={2}
            placeholder={PITCH_EXAMPLES[example]}
            value={values.hook}
            onChange={(e) => set("hook", clip(e.target.value, HOOK_MAX))}
            {...describe("hook", errors, "hook-hint hook-count")}
            className={`${inputClass} resize-none`}
          />
          <p id="hook-count" className="text-right text-[13px] font-medium text-moon-muted">
            {[...values.hook].length}/{HOOK_MAX}
          </p>
        </Field>
      </div>

      <div className={section(1)}>
        <DetailsFields
          birthDate={initial.birthDate}
          onBirthday={() => clear("birthday")}
          profession={values.profession}
          onProfession={(v) => set("profession", v)}
          options={options.interests}
          interests={values.interests}
          onInterests={(v) => set("interests", v)}
          errors={errors}
        />
      </div>

      <div className={section(2)}>
        <PromptField
          prompts={options.prompts}
          promptId={values.promptId}
          onPrompt={(id) => set("promptId", id)}
          answer={answers[values.promptId] ?? ""}
          onAnswer={(v) => setAnswers((a) => ({ ...a, [values.promptId]: v }))}
          errors={errors}
        />
        <Field
          field="bio"
          label={
            <>
              Short bio <Optional />
            </>
          }
          errors={errors}
        >
          {isHost ? (
            <p id="bio-hint" className="text-[15px] text-moon-muted">
              Everyone can read it on your host profile.
            </p>
          ) : null}
          <textarea
            id="bio"
            rows={3}
            value={values.bio}
            onChange={(e) => set("bio", clip(e.target.value, BIO_MAX))}
            {...describe("bio", errors, isHost ? "bio-hint bio-count" : "bio-count")}
            className={`${inputClass} resize-none`}
          />
          <p id="bio-count" className="text-right text-[13px] font-medium text-moon-muted">
            {[...values.bio].length}/{BIO_MAX}
          </p>
        </Field>
        <Field
          field="weekends"
          label={
            <>
              Find me on weekends… <Optional />
            </>
          }
          errors={errors}
        >
          <input
            id="weekends"
            type="text"
            placeholder="…at the Sunday flea market"
            value={values.weekends}
            onChange={(e) => set("weekends", clip(e.target.value, WEEKENDS_MAX))}
            {...describe("weekends", errors)}
            className={`${inputClass} min-h-[56px]`}
          />
        </Field>
        <fieldset className="flex min-w-0 flex-col gap-4">
          <legend className="mb-2 text-[17px] font-semibold text-moon">Instagram and LinkedIn</legend>
          <p id="links-hint" className="text-[15px] text-moon-muted">
            Only you, huco and the hosts of events you request see these. Paid events need one.
          </p>
          <Field field="instagram" label="Instagram handle" errors={errors}>
            <input
              id="instagram"
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="@yourname"
              value={values.instagram}
              onChange={(e) => set("instagram", e.target.value)}
              {...describe("instagram", errors, "links-hint")}
              className={`${inputClass} min-h-[56px]`}
            />
          </Field>
          <Field field="linkedin" label="LinkedIn profile link" errors={errors}>
            <input
              id="linkedin"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="linkedin.com/in/yourname"
              value={values.linkedin}
              onChange={(e) => set("linkedin", e.target.value)}
              {...describe("linkedin", errors, "links-hint")}
              className={`${inputClass} min-h-[56px]`}
            />
          </Field>
          {isHost ? (
            <label className="flex min-h-[44px] items-center gap-3 text-[17px] text-moon">
              <input
                type="checkbox"
                checked={values.showInstagram}
                onChange={(e) => set("showInstagram", e.target.checked)}
                className="focus-ring h-6 w-6 accent-[#B9F2C6]"
              />
              Show my Instagram on my host profile
            </label>
          ) : null}
        </fieldset>
      </div>

      <div className="mt-auto flex flex-col gap-4">
        <FieldError field="form" errors={errors} />
        <button
          type="submit"
          disabled={!ready || saving || uploading}
          className="pill-button min-h-[60px] w-full bg-sun text-ink-on-sun disabled:opacity-70"
        >
          {saving ? "Saving…" : label}
        </button>
      </div>
    </form>
  );
}
