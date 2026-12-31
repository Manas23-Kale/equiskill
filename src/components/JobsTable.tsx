"use client";

import { ErrorNotice, Loading, Notice, TableScroll } from "@/components/ui";
import { formatSalaryRange } from "@/lib/format";
import type { Job } from "@/lib/jobs";
import { APPLICATION_LABELS, STATES, type ApplicationStatus } from "@/lib/reference";
import { useApi } from "@/lib/useApi";

interface Props {
  query: string;
  caption: string;
  onPage: (page: number) => void;
  onOpen: (job: Job) => void;
  /** Job ID to the status of this candidate's application. */
  applied: Record<string, ApplicationStatus>;
}

export function JobsTable({ query, caption, onPage, onOpen, applied }: Props) {
  const { data, error, loading, reload } = useApi<{ jobs: Job[]; page: number; has_more: boolean }>(`/api/jobs?${query}`);

  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (!data) return <Loading label="Loading open jobs" />;

  return (
    <div aria-busy={loading}>
      <p role="status" className="mb-2 text-sm">
        {loading ? "Loading open jobs" : `Page ${data.page}: ${data.jobs.length} listings shown`}
      </p>
      {data.jobs.length === 0 ? (
        <Notice title="No open listings found.">
          <p>Try other words or fewer filters.</p>
        </Notice>
      ) : (
        <TableScroll label={caption}>
          <table className="data-table min-w-260">
            <caption>{caption}</caption>
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Type</th>
                <th scope="col">Company</th>
                <th scope="col">Sector</th>
                <th scope="col">Location</th>
                <th scope="col">Monthly pay or stipend</th>
                <th scope="col">Skills</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.jobs.map((job) => (
                <tr key={job.id}>
                  <th scope="row">{job.title}</th>
                  <td>{job.listing_type === "program" ? "Skilling program" : "Job"}</td>
                  <td>{job.company.name}</td>
                  <td>{job.sector}</td>
                  <td>{job.district}, {STATES[job.state] ?? job.state}</td>
                  <td className="font-mono">{formatSalaryRange(job.min_salary, job.max_salary)}</td>
                  <td>{job.required_skills?.join(", ") || "Not listed"}</td>
                  <td>
                    <button type="button" className={applied[job.id] ? "btn-outline" : "btn"} aria-label={`${applied[job.id] ? "View" : "Apply"}: ${job.title}, ${job.company.name}`} onClick={() => onOpen(job)}>
                      {applied[job.id] ? "View" : "Apply"}
                    </button>
                    {applied[job.id] && <span className="mt-1 block text-xs">{APPLICATION_LABELS[applied[job.id]]}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      {(data.page > 1 || data.has_more) && (
        <nav aria-label="Job pages" className="mt-3 flex items-center gap-3 text-sm">
          <button type="button" className="btn-outline" disabled={loading || data.page <= 1} onClick={() => onPage(data.page - 1)}>
            Previous
          </button>
          <span>Page {data.page}</span>
          <button type="button" className="btn-outline" disabled={loading || !data.has_more} onClick={() => onPage(data.page + 1)}>
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
