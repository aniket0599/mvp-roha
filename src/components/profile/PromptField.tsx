"use client";

import { ANSWER_MAX, clip, type ProfileErrors } from "@/lib/profile/rules";
import type { Prompt } from "@/lib/profile/server";
import { FieldError, Optional, describe, inputClass, labelClass } from "./fields";

/** One optional answer to one prompt. Switching prompts keeps what was typed under each until saved. */
export function PromptField({
  prompts,
  promptId,
  onPrompt,
  answer,
  onAnswer,
  errors,
}: {
  prompts: Prompt[];
  promptId: string;
  onPrompt: (id: string) => void;
  answer: string;
  onAnswer: (v: string) => void;
  errors: ProfileErrors;
}) {
  return (
    <fieldset data-field className="flex min-w-0 flex-col gap-3">
      <legend className={`${labelClass} mb-3`}>
        Finish one <Optional />
      </legend>
      <div className="flex flex-wrap gap-2">
        {prompts.map((p) => (
          <label
            key={p.id}
            className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[22px] border-2 border-edge px-4 py-2 text-[15px] font-semibold text-moon focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-sun has-[:checked]:border-moon"
          >
            <input
              type="radio"
              name="prompt"
              value={p.id}
              checked={p.id === promptId}
              onChange={() => onPrompt(p.id)}
              className="h-5 w-5 shrink-0 accent-[#FBE47A] outline-none"
            />
            {p.text}
          </label>
        ))}
      </div>
      <textarea
        id="answer"
        rows={2}
        aria-label={prompts.find((p) => p.id === promptId)?.text ?? "Your answer"}
        value={answer}
        onChange={(e) => onAnswer(clip(e.target.value, ANSWER_MAX))}
        {...describe("answer", errors, "answer-count")}
        className={`${inputClass} resize-none`}
      />
      <p id="answer-count" className="text-right text-[13px] font-medium text-moon-muted">
        {[...answer].length}/{ANSWER_MAX}
      </p>
      <FieldError field="answer" errors={errors} />
    </fieldset>
  );
}
