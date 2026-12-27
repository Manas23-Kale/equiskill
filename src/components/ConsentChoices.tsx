"use client";

export interface Consents {
  visible_to_employers: boolean;
  share_contact: boolean;
  consent_followup: boolean;
}

/** The three optional choices. All start off, and contact sharing depends on being visible. */
export function ConsentChoices({ value, onChange }: { value: Consents; onChange: (value: Consents) => void }) {
  const choices: { key: keyof Consents; label: string; disabled?: boolean }[] = [
    { key: "visible_to_employers", label: "Verified employers may find me and see my name, location, skills and summary." },
    { key: "share_contact", label: "Those employers may also see my email and mobile number.", disabled: !value.visible_to_employers },
    { key: "consent_followup", label: "EquiSkill may call me about my training and employment, on either number I give." },
  ];
  return (
    <fieldset className="border border-line p-3">
      <legend className="px-1 text-sm font-semibold">Your choices (optional)</legend>
      {choices.map(({ key, label, disabled }) => (
        <label key={key} className="flex items-start gap-2 py-1.5 text-sm">
          <input
            type="checkbox"
            className="mt-1 size-4 shrink-0"
            checked={value[key]}
            disabled={disabled}
            onChange={(event) => {
              const next = { ...value, [key]: event.target.checked };
              if (!next.visible_to_employers) next.share_contact = false;
              onChange(next);
            }}
          />
          <span>{label}</span>
        </label>
      ))}
      <p className="text-sm text-muted">You can change these at any time in your portal.</p>
    </fieldset>
  );
}
