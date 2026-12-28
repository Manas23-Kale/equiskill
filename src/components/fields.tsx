import type { ComponentProps } from "react";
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
  return (
    <label className="block text-sm font-semibold">
      {label}
      <select {...select} className="field mt-1 font-normal">
        <option value="">Choose</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
}

/** A company's official registration, for the register and verification forms. */
export function RegistrationFields({ type, number }: { type?: string; number?: string }) {
  return (
    <>
      <SelectField label="Company registration type" name="registration_type" options={Object.entries(REGISTRATION_TYPES)} defaultValue={type} required />
      <TextField label="Registration number" name="registration_number" defaultValue={number} minLength={3} maxLength={50} autoComplete="off" required />
    </>
  );
}
