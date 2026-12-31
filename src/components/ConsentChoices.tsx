"use client";

import { useLocale } from "@/i18n/LocaleContext";

export interface Consents {
  visible_to_employers: boolean;
  share_contact: boolean;
  consent_followup: boolean;
  share_certificates: boolean;
  job_alerts: boolean;
}

/**
 * The optional choices. All start off, and contact sharing depends on being visible. The two that use
 * a phone number stay closed, with a reason, until it is known to belong to this person.
 */
export function ConsentChoices(props: {
  value: Consents;
  onChange: (value: Consents) => void;
  phoneProblem?: string;
  inPortal?: boolean;
}) {
  const { t } = useLocale();
  const { value, onChange, phoneProblem, inPortal } = props;
  const choices: { key: keyof Consents; label: string; disabled?: boolean }[] = [
    { key: "visible_to_employers", label: t("choices.visible") },
    { key: "share_contact", label: t("choices.contact"), disabled: !value.visible_to_employers || !!phoneProblem },
    { key: "consent_followup", label: t("choices.calls"), disabled: !!phoneProblem },
  ];
  if (inPortal) {
    choices.unshift({ key: "job_alerts", label: t("choices.alerts") });
    choices.splice(3, 0, {
      key: "share_certificates",
      label: t("choices.certificates"),
    });
  }
  return (
    <fieldset className="border border-line p-3">
      <legend className="px-1 text-sm font-semibold">{t("choices.title")}</legend>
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
      {phoneProblem && <p className="mb-1 text-sm">{phoneProblem}</p>}
      <p className="text-sm text-muted">{t("choices.later")}</p>
    </fieldset>
  );
}
