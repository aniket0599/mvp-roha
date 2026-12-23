"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { SaveResult } from "@/lib/profile/actions";
import type { ProfileErrors, ProfileField } from "@/lib/profile/rules";

export const inputClass =
  "focus-ring w-full rounded-[28px] border-2 border-edge bg-night-raised px-5 py-3 text-[17px] text-moon placeholder:text-moon-muted aria-[invalid=true]:border-sun";
export const labelClass = "text-[15px] font-semibold text-moon-muted";
export const Optional = () => <span className="font-medium">(optional)</span>;

export function FieldError({ field, errors }: { field: ProfileField | "form"; errors: ProfileErrors }) {
  return errors[field] ? (
    <p id={`${field}-error`} role="alert" className="text-[15px] font-semibold text-sun">
      {errors[field]}
    </p>
  ) : null;
}

/** aria-invalid and aria-describedby for a field, with an optional hint always read out. */
export function describe(field: ProfileField, errors: ProfileErrors, hint?: string) {
  const ids = [hint, errors[field] ? `${field}-error` : null].filter(Boolean).join(" ");
  return { "aria-invalid": errors[field] ? true : undefined, "aria-describedby": ids || undefined } as const;
}

/** Brings a field into view and focuses it. Interests are a group, so its first chip gets focus. */
export function focusField(field: ProfileField) {
  const el = document.getElementById(field);
  const target = el instanceof HTMLFieldSetElement ? el.querySelector<HTMLElement>("button") : el;
  target?.focus({ preventScroll: true });
  (el?.closest("[data-field]") ?? el)?.scrollIntoView({ block: "center" });
}

export function Field({
  field,
  label,
  errors,
  className = "",
  children,
}: {
  field: ProfileField;
  label: ReactNode;
  errors: ProfileErrors;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div data-field className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <label htmlFor={field} className={labelClass}>
        {label}
      </label>
      {children}
      <FieldError field={field} errors={errors} />
    </div>
  );
}

const FAILED = "That didn't save. Check your connection and try again.";

/**
 * False until the page's script is running. Buttons wait for it: before that, the browser would
 * submit the form itself.
 */
export function useReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}

/**
 * Runs a save once at a time. Typed text stays on the form when it fails; someone signed out
 * meanwhile goes to sign in and comes back.
 */
export function useSave() {
  const running = useRef(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<ProfileErrors>({});

  async function save(run: () => Promise<SaveResult>, onSaved: () => void, onErrors?: (errors: ProfileErrors) => void) {
    if (running.current) return;
    running.current = true;
    setSaving(true);
    setErrors({});
    let result: SaveResult;
    try {
      result = await run();
    } catch {
      result = { status: "error", errors: { form: FAILED } };
    }
    if (result.status === "ok") return onSaved(); // stays "saving" until the next page opens
    if (result.status === "signed-out") {
      window.location.assign(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    running.current = false;
    setSaving(false);
    setErrors(result.errors);
    onErrors?.(result.errors);
  }

  /** Editing a field takes its error away. */
  const clear = useCallback((field: ProfileField) => setErrors(({ [field]: gone, ...rest }) => (gone ? rest : { ...rest })), []);

  return { saving, errors, setErrors, clear, save };
}
