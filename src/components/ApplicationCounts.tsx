import type { ApplicationStatus } from "@/lib/reference";

/** How a candidate's applications stand. Withdrawn ones are not counted. */
export function ApplicationCounts({ applications }: { applications: { status: ApplicationStatus }[] }) {
  const count = (...statuses: ApplicationStatus[]) => applications.filter(({ status }) => statuses.includes(status)).length;
  const cards: [label: string, value: number, note: string][] = [
    ["Applied", applications.length - count("withdrawn"), "All applications sent"],
    ["Pending or in review", count("applied", "in_review"), "Waiting for the employer"],
    ["Shortlisted or selected", count("shortlisted", "selected"), `${count("selected")} selected`],
    ["Rejected", count("rejected"), "Not taken forward"],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {cards.map(([label, value, note]) => (
        <div key={label} className="flex flex-col lift border border-line border-t-4 border-t-link p-3">
          <dt className="text-sm font-semibold">{label}</dt>
          <dd className="font-mono text-2xl font-bold">{value}</dd>
          <dd className="text-xs text-muted">{note}</dd>
        </div>
      ))}
    </dl>
  );
}
