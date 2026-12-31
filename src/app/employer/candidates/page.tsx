import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { FilterSelect } from "@/components/FilterSelect";
import { MatchNote, MatchScore, ReadinessTag } from "@/components/MatchScore";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, Notice, PageHeading, PortalTag, TableScroll } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { formatNumber } from "@/lib/format";
import { cleanSector, cleanState, cleanText } from "@/lib/input";
import { SEARCH_PAGE_SIZE, searchCandidates, type CandidateMatch } from "@/lib/matching";
import { getEmployerOverview } from "@/lib/portalData";
import { EMPLOYMENT_LABELS, SECTORS, STATES } from "@/lib/reference";

export const metadata: Metadata = { title: "Find candidates" };

export default function FindCandidatesPage({ searchParams }: PageProps<"/employer/candidates">) {
  return (
    <>
      <PageHeading title="Find candidates" tag={<PortalTag number="02" />}>
        Only candidates who agreed to be found by employers are listed.
      </PageHeading>
      <SectionTabs portal="employer" current="/employer/candidates" />
      <Suspense fallback={<Loading label="Loading candidates" />}>
        <CandidateSearch searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CandidateSearch({ searchParams }: Pick<PageProps<"/employer/candidates">, "searchParams">) {
  const session = await requirePortalSession("employer");
  const companyId = session.company_id;
  const { company, jobs } = await getEmployerOverview(companyId);
  if (!companyId || !company) return <Notice tone="warn" title="No company is linked to this login, so it cannot search for candidates." />;
  // Anyone can register as an employer, so personal data stays closed until a reviewer has checked the company.
  if (!company.verified) return <Notice tone="warn" title="You can search for candidates once a reviewer has verified your company." />;

  const params = await searchParams;
  const state = cleanState(params.state);
  const sector = cleanSector(params.sector);
  const skill = cleanText(params.skill, 2, 50);
  const listing = jobs.find((job) => job.id === params.listing);
  const page = Math.min(1000, Math.max(1, Number.parseInt(String(params.page), 10) || 1));
  const { data, setup } = await loadOrSetup(() => searchCandidates({ companyId, jobId: listing?.id ?? null, skill, state, sector, page }));
  if (setup !== null) return <Notice tone="warn" title={setup} />;

  const total = data[0]?.total ?? 0;
  const pageLink = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({ listing: listing?.id, skill, state, sector })) if (value) query.set(key, value);
    query.set("page", String(target));
    return `/employer/candidates?${query}`;
  };

  return (
    <>
      <Form
        action="/employer/candidates"
        key={JSON.stringify([listing?.id, skill, state, sector])}
        className="mb-5 grid items-end gap-3 border border-line bg-panel p-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <FilterSelect
          name="listing"
          label="Match to your listing"
          allLabel="Best of my open jobs"
          options={jobs.filter((job) => job.required_skills.length > 0).map((job) => [job.id, job.title])}
          defaultValue={listing?.id ?? ""}
        />
        <label className="block text-sm font-semibold">
          Skill
          <input name="skill" defaultValue={skill ?? ""} maxLength={50} className="field mt-1 font-normal" />
        </label>
        <FilterSelect name="state" label="State or UT" allLabel="All states" options={Object.entries(STATES)} defaultValue={state ?? ""} />
        <FilterSelect name="sector" label="Sector" allLabel="All sectors" options={SECTORS.map((s) => [s, s])} defaultValue={sector ?? ""} />
        <div className="flex gap-2">
          <button type="submit" className="btn">Search</button>
          <Link href="/employer/candidates" className="btn-outline">Clear</Link>
        </div>
      </Form>

      {data.length === 0 ? (
        <Notice title="No candidates found."><p>Try fewer filters or a different skill.</p></Notice>
      ) : (
        <>
          <p className="mb-2 text-sm">
            {formatNumber(total)} candidates.{" "}
            {listing
              ? `Compared with ${listing.title}. The highest match comes first.`
              : "Each is compared with the open job of yours that suits them best. The highest match comes first."}
          </p>
          <MatchNote />
          <MatchesTable rows={data} />
          <nav aria-label="Candidate pages" className="mt-3 flex items-center gap-3 text-sm">
            {page > 1 && <Link href={pageLink(page - 1)} className="btn-outline">Previous</Link>}
            <span>Page {page} of {Math.ceil(total / SEARCH_PAGE_SIZE)}</span>
            {page * SEARCH_PAGE_SIZE < total && <Link href={pageLink(page + 1)} className="btn-outline">Next</Link>}
          </nav>
        </>
      )}
    </>
  );
}

function MatchesTable({ rows }: { rows: CandidateMatch[] }) {
  return (
    <TableScroll label="Matching candidates">
      <table className="data-table min-w-300">
        <caption>Candidates who agreed to be found</caption>
        <thead>
          <tr>
            <th scope="col">Candidate</th>
            <th scope="col">Match</th>
            <th scope="col">Skills</th>
            <th scope="col">Background</th>
            <th scope="col">Location</th>
            <th scope="col">Contact</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.profile_id}>
              <th scope="row">
                {row.full_name}
                <ReadinessTag score={row.readiness} />
                {row.unverified && <span className="block text-xs font-semibold text-warn">Unverified account</span>}
              </th>
              <td><MatchScore match={row} jobTitle={row.job_title} /></td>
              <td>{row.skills.join(", ") || "None listed"}</td>
              <td>
                {row.sector}, {EMPLOYMENT_LABELS[row.employment_status] ?? row.employment_status}
                <span className="block text-xs text-muted">
                  {row.qualification ?? "Qualification not given"}
                  {row.experience_years !== null && `. Years of experience: ${row.experience_years}`}
                </span>
                {row.summary && <span className="mt-1 block text-xs break-words">{row.summary}</span>}
              </td>
              <td>{row.district}, {STATES[row.state] ?? row.state}</td>
              <td className="break-all">
                {row.email ? (
                  <>
                    {row.email}
                    <span className="block font-mono">{row.primary_phone}</span>
                  </>
                ) : (
                  <span className="whitespace-nowrap">Not shared</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}
