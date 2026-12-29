"use client";

import { CheckCircle2, Circle } from "lucide-react";
import { useI18n } from "@/i18n/client";

// Unicode classes (RegExp constructor keeps the ES2017 type-check target happy).
const LETTER = new RegExp("\\p{L}", "u");
const DIGIT = new RegExp("\\p{Nd}", "u");
const SYMBOL = new RegExp("[^\\p{L}\\p{N}]", "u");
const UPPER = new RegExp("\\p{Lu}", "u");
const LOWER = new RegExp("\\p{Ll}", "u");

/** Same scoring as iOS `PasswordStrength`. */
export function passwordStrength(password: string) {
  const hasLetters = LETTER.test(password);
  const hasDigits = DIGIT.test(password);
  const hasSymbols = SYMBOL.test(password);
  const hasMixedCase = UPPER.test(password) && LOWER.test(password);
  const length = [...password].length;
  let value = 0;
  if (length >= 8) value += 1;
  if (hasLetters && hasDigits) value += 1;
  if (hasSymbols || hasMixedCase) value += 1;
  if (length >= 12) value += 1;
  const score = password ? Math.max(1, value) : 0;
  return { score, meetsMinimum: length >= 8 && hasLetters && hasDigits, hasLetters, hasDigits, length };
}

const strengthColor = (score: number) => (score <= 1 ? "#dc2626" : score === 2 ? "var(--amber)" : "var(--emerald)");

export function StrengthBar({ password }: { password: string }) {
  const { score } = passwordStrength(password);
  return (
    <div className="flex gap-1.5" aria-hidden>
      {[0, 1, 2, 3].map((index) => (
        <span key={index} className="h-1 flex-1 rounded-full transition-colors"
          style={{ background: index < score ? strengthColor(score) : "color-mix(in srgb, var(--slate) 18%, transparent)" }} />
      ))}
    </div>
  );
}

export function StrengthMeter({ password }: { password: string }) {
  const { t } = useI18n();
  const strength = passwordStrength(password);
  const requirement = (title: string, met: boolean) => (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${met ? "text-emerald" : "text-slate"}`}>
      {met ? <CheckCircle2 size={12} /> : <Circle size={12} />}{t(title)}
    </span>
  );
  return (
    <div className="space-y-2 px-1">
      <StrengthBar password={password} />
      <div className="flex flex-wrap gap-x-3.5 gap-y-1">
        {requirement("8+ символов", strength.length >= 8)}
        {requirement("Буквы", strength.hasLetters)}
        {requirement("Цифры", strength.hasDigits)}
      </div>
    </div>
  );
}
