"use client";

import { useRef, useState } from "react";
import { saveDetails, skipDetails, type DetailsInput } from "@/lib/profile/actions";
import { validateDetails, type ProfileErrors, type ProfileField } from "@/lib/profile/rules";
import type { Interest } from "@/lib/profile/server";
import { DetailsFields, readBirthday } from "./DetailsFields";
import { FieldError, focusField, useReady, useSave } from "./fields";

const FIELDS: ProfileField[] = ["birthday", "profession", "interests"];

export function DetailsForm({
  next,
  canSkip,
  options,
  initial,
}: {
  next: string;
  canSkip: boolean;
  options: Interest[];
  initial: DetailsInput;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [profession, setProfession] = useState(initial.profession);
  const [interests, setInterests] = useState(initial.interests);
  const { saving, errors, setErrors, clear, save } = useSave();
  const ready = useReady();
  const leave = () => window.location.replace(next);

  function showErrors(found: ProfileErrors) {
    setErrors(found);
    const first = FIELDS.find((f) => found[f]);
    if (first) requestAnimationFrame(() => focusField(first));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !form.current) return;
    const input = { birthDate: readBirthday(form.current), profession, interests };
    const found = validateDetails(input).errors;
    if (Object.keys(found).length > 0) return showErrors(found);
    void save(() => saveDetails(input), leave, showErrors);
  }

  return (
    <form ref={form} onSubmit={submit} noValidate aria-busy={saving} className="flex flex-1 flex-col gap-8">
      <DetailsFields
        birthDate={initial.birthDate}
        onBirthday={() => clear("birthday")}
        profession={profession}
        onProfession={setProfession}
        options={options}
        interests={interests}
        onInterests={(v) => {
          clear("interests");
          setInterests(v);
        }}
        errors={errors}
      />
      <div className="mt-auto flex flex-col gap-3">
        <FieldError field="form" errors={errors} />
        <button type="submit" disabled={!ready || saving} className="pill-button min-h-[60px] w-full bg-sun text-ink-on-sun disabled:opacity-70">
          {saving ? "Saving…" : "Save"}
        </button>
        {canSkip ? (
          <button
            type="button"
            disabled={!ready || saving}
            onClick={() => void save(skipDetails, leave)}
            className="pill-button w-full text-moon-muted"
          >
            Later
          </button>
        ) : null}
      </div>
    </form>
  );
}
