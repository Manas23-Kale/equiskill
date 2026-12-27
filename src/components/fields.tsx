import type { ComponentProps } from "react";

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
