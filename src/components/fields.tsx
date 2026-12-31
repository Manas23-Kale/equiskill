"use client";

import type { ComponentProps } from "react";
import { useLocale } from "@/i18n/LocaleContext";
import { REGISTRATION_TYPES } from "@/lib/reference";

export function TextField({ label, ...input }: { label: string } & ComponentProps<"input">) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input {...input} className="field mt-1 font-normal" />
    </label>
  );
}

export function SelectField({ label, options, ...select }: { label: string; options: [value: string, label: string][] } & ComponentProps<"select">) {
  const { t } = useLocale();
  return (
    <label className="block text-sm font-semibold">
      {label}
      <select {...select} className="field mt-1 font-normal">
        <option value="">{t("field.choose")}</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
}

/** A company's official registration, for the register and verification forms. */
export function RegistrationFields({ type, number }: { type?: string; number?: string }) {
  const { t, option } = useLocale();
  return (
    <>
      <SelectField label={t("field.companyType")} name="registration_type" options={Object.entries(REGISTRATION_TYPES).map(([code, name]) => [code, option(name)])} defaultValue={type} required />
      <TextField label={t("field.companyNumber")} name="registration_number" defaultValue={number} minLength={3} maxLength={50} autoComplete="off" required />
    </>
  );
}
