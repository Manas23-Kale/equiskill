"use client";

import { ErrorNotice, Loading, Notice, TableScroll } from "@/components/ui";
import { useLocale } from "@/i18n/LocaleContext";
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
  const { t, option } = useLocale();
  const { data, error, loading, reload } = useApi<{ jobs: Job[]; page: number; has_more: boolean }>(`/api/jobs?${query}`);

  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (!data) return <Loading label={t("jobs.loading")} />;

  return (
    <div aria-busy={loading}>
      <p role="status" className="mb-2 text-sm">
        {loading ? t("jobs.loading") : t("jobs.count", { page: data.page, n: data.jobs.length })}
      </p>
      {data.jobs.length === 0 ? (
        <Notice title={t("jobs.none")}>
          <p>{t("jobs.noneText")}</p>
        </Notice>
      ) : (
        <TableScroll label={caption}>
          <table className="data-table min-w-260">
            <caption>{caption}</caption>
            <thead>
              <tr>
                <th scope="col">{t("jobs.colTitle")}</th>
                <th scope="col">{t("jobs.type")}</th>
                <th scope="col">{t("jobs.company")}</th>
                <th scope="col">{t("field.sector")}</th>
                <th scope="col">{t("jobs.location")}</th>
                <th scope="col">{t("jobs.pay")}</th>
                <th scope="col">{t("jobs.skills")}</th>
                <th scope="col">{t("jobs.action")}</th>
              </tr>
            </thead>
            <tbody>
              {data.jobs.map((job) => (
                <tr key={job.id}>
                  <th scope="row" lang="en">{job.title}</th>
                  <td>{t(job.listing_type === "program" ? "jobs.program" : "jobs.job")}</td>
                  <td lang="en">{job.company.name}</td>
                  <td>{option(job.sector)}</td>
                  <td>{job.district}, {option(STATES[job.state] ?? job.state)}</td>
                  <td className="font-mono">{formatSalaryRange(job.min_salary, job.max_salary)}</td>
                  <td>{job.required_skills?.join(", ") || t("jobs.notListed")}</td>
                  <td>
                    <button type="button" className={applied[job.id] ? "btn-outline" : "btn"} aria-label={`${t(applied[job.id] ? "jobs.view" : "jobs.apply")}: ${job.title}, ${job.company.name}`} onClick={() => onOpen(job)}>
                      {t(applied[job.id] ? "jobs.view" : "jobs.apply")}
                    </button>
                    {applied[job.id] && <span className="mt-1 block text-xs">{option(APPLICATION_LABELS[applied[job.id]])}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      {(data.page > 1 || data.has_more) && (
        <nav aria-label={t("jobs.pages")} className="mt-3 flex items-center gap-3 text-sm">
          <button type="button" className="btn-outline" disabled={loading || data.page <= 1} onClick={() => onPage(data.page - 1)}>
            {t("jobs.previous")}
          </button>
          <span>{t("jobs.page", { page: data.page })}</span>
          <button type="button" className="btn-outline" disabled={loading || !data.has_more} onClick={() => onPage(data.page + 1)}>
            {t("jobs.next")}
          </button>
        </nav>
      )}
    </div>
  );
}
