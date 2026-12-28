import { FilterSelect } from "@/components/FilterSelect";
import { SECTORS, STATES } from "@/lib/reference";
import type { FilterOptions } from "@/lib/reports/filters";

export const FILTER_NAMES = ["state", "company", "year", "month", "from", "to", "sector", "program"] as const;
export type FilterValues = Partial<Record<(typeof FILTER_NAMES)[number], string>>;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The filters shared by the page and the PDF form. */
export function FilterFields({ options, values }: { options: FilterOptions; values: FilterValues }) {
  const programs: [label: string, items: [value: string, name: string][]][] = [
    ["Training providers", options.providers.map((name) => [`provider:${name}`, name])],
    ["Skilling programs", options.programs.map(({ id, name, company }) => [`program:${id}`, `${name}, ${company}`])],
    ["Courses", options.courses.map(({ id, name, company }) => [`course:${id}`, `${name}, ${company}`])],
  ];
  return (
    <>
      <FilterSelect name="state" label="Area" allLabel="Whole country" options={Object.entries(STATES)} defaultValue={values.state ?? ""} />
      <FilterSelect name="company" label="Company" allLabel="All verified companies" options={options.companies.map(({ id, name, state }) => [id, `${name} (${STATES[state] ?? state})`])} defaultValue={values.company ?? ""} />
      <FilterSelect name="sector" label="Sector" allLabel="All sectors" options={SECTORS.map((s) => [s, s])} defaultValue={values.sector ?? ""} />
      <label className="block min-w-0 text-sm font-semibold">
        Program or course
        <select name="program" defaultValue={values.program ?? ""} className="field mt-1 font-normal">
          <option value="">All programs and courses</option>
          {programs.map(([label, items]) => items.length > 0 && (
            <optgroup key={label} label={label}>
              {items.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <FilterSelect name="year" label="Year" allLabel="All years" options={options.years.map((year) => [String(year), String(year)])} defaultValue={values.year ?? ""} />
      <FilterSelect name="month" label="Month (choose a year too)" allLabel="Whole year" options={MONTHS.map((name, i) => [String(i + 1).padStart(2, "0"), name])} defaultValue={values.month ?? ""} />
      <label className="block min-w-0 text-sm font-semibold">
        Or from date
        <input type="date" name="from" defaultValue={values.from ?? ""} min="2000-01-01" className="field mt-1 font-normal" />
      </label>
      <label className="block min-w-0 text-sm font-semibold">
        To date
        <input type="date" name="to" defaultValue={values.to ?? ""} min="2000-01-01" className="field mt-1 font-normal" />
      </label>
    </>
  );
}
