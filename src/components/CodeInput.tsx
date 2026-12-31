import type { ComponentProps } from "react";

/** Six digits, used for PINs and OTPs. */
export function CodeInput(props: { id: string; label: string; onValue: (value: string) => void; invalid?: boolean } & ComponentProps<"input">) {
  const { id, label, onValue, invalid, ...input } = props;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <input
        {...input}
        id={id}
        className="field mt-1 font-mono text-lg tracking-[0.3em]"
        onChange={(event) => onValue(event.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        pattern="\d{6}"
        title="6 digits"
        maxLength={6}
        required
        aria-invalid={invalid || undefined}
      />
    </div>
  );
}
