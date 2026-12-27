export function FilterSelect(props: {
  name: string;
  label: string;
  allLabel: string;
  options: [value: string, label: string][];
  defaultValue: string;
}) {
  const { name, label, allLabel, options, defaultValue } = props;
  return (
    <label className="block text-sm font-semibold">
      {label}
      <select name={name} defaultValue={defaultValue} className="field mt-1 font-normal">
        <option value="">{allLabel}</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  );
}

/** Turns a filter form into a query string, leaving out empty fields. Paging restarts at 1. */
export function formQuery(form: HTMLFormElement): string {
  const query = new URLSearchParams();
  for (const [name, value] of new FormData(form)) {
    if (typeof value === "string" && value.trim()) query.set(name, value.trim());
  }
  return query.toString();
}
