"use client";

import { ErrorNotice, Loading, Notice, TableScroll } from "@/components/ui";
import { formatSalaryRange } from "@/lib/format";
import { STATES } from "@/lib/reference";
import { useApi } from "@/lib/useApi";

interface JobsResponse {
  jobs: {
    id: string;
    title: string;
    sector: string;
    state: string;
    district: string;
    min_salary: number | null;
    max_salary: number | null;
    company: { id: string; name: string };
    // Absent until the Phase 5 migration is run.
    listing_type?: string;
    required_skills?: string[];
  }[];
  page: number;
  has_more: boolean;
}

export function JobsTable({ query, caption, onPage }: { query: string; caption: string; onPage?: (page: number) => void }) {
  const { data, error, loading, reload } = useApi<JobsResponse>(`/api/jobs?${query}`);

  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (!data) return <Loading label="Loading open jobs" />;

  return (
    <div aria-busy={loading}>
      <p role="status" className="mb-2 text-sm">
        {loading ? "Loading open jobs" : `Page ${data.page}: ${data.jobs.length} listings shown`}
      </p>
      {data.jobs.length === 0 ? (
        <Notice title="No open listings found.">
          <p>Try another state or sector.</p>
        </Notice>
      ) : (
        <TableScroll label={caption}>
          <table className="data-table min-w-240">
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
                  <td>{formatSalaryRange(job.min_salary, job.max_salary)}</td>
                  <td>{job.required_skills?.join(", ") || "Not listed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      {onPage && (data.page > 1 || data.has_more) && (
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
