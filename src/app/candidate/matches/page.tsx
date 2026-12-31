import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { MatchNote, MatchScore } from "@/components/MatchScore";
import { SectionTabs } from "@/components/SectionTabs";
import { FactTable, Loading, Notice, PageHeading, PortalTag, Section, TableScroll } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { formatDateTime, formatSalaryRange } from "@/lib/format";
import { getJobAlerts, getJobMatches, getReadiness, type JobAlert, type Readiness } from "@/lib/matching";
import { getCandidateProfile } from "@/lib/portalData";
import { readinessLevel } from "@/lib/readiness";
import { STATES } from "@/lib/reference";

export const metadata: Metadata = { title: "Job alerts and matches" };

export default function MatchesPage() {
  return (
    <>
      <PageHeading title="Job alerts and matches" tag={<PortalTag number="01" />}>New jobs that suit you, and how your profile compares.</PageHeading>
      <SectionTabs portal="candidate" current="/candidate/matches" />
      <Suspense fallback={<Loading label="Comparing your profile with open jobs" />}>
        <Matches />
      </Suspense>
    </>
  );
}

const location = (job: { district: string; state: string }) => `${job.district}, ${STATES[job.state] ?? job.state}`;

async function Matches() {
  const { profile_id: id } = await requirePortalSession("candidate");
  const { data, setup } = await loadOrSetup(() =>
    Promise.all([getCandidateProfile(id), getJobAlerts(id), getJobMatches(id), getReadiness(id)]),
  );
  if (setup !== null) return <Notice tone="warn" title={setup} />;
  const [profile, alerts, matches, readiness] = data;

  return (
    <>
      <MatchNote />
      <Section title="Job alerts">
        <Alerts alerts={alerts} alertsOn={profile?.job_alerts === true} ready={(readiness?.readiness ?? 0) >= 40} />
      </Section>

      <Section title="Best matches among open jobs">
        {matches.length === 0 ? (
          <Notice title="No open job asks for the skills you have saved.">
            <p><Link href="/candidate/profile" className="link">Add your skills</Link> or <Link href="/candidate/jobs" className="link">search all jobs</Link>.</p>
          </Notice>
        ) : (
          <TableScroll label="Best matches">
            <table className="data-table min-w-200">
              <caption>Highest match first, without jobs you applied for</caption>
              <thead>
                <tr>
                  <th scope="col">Job</th>
                  <th scope="col">Match</th>
                  <th scope="col">Location</th>
                  <th scope="col">Monthly pay</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {matches.map(({ job, match }) => (
                  <tr key={job.id}>
                    <th scope="row">
                      {job.title}
                      <span className="block text-xs font-normal">{job.company.name}</span>
                    </th>
                    <td><MatchScore match={match} /></td>
                    <td>{location(job)}</td>
                    <td className="font-mono">{formatSalaryRange(job.min_salary, job.max_salary)}</td>
                    <td><JobLink id={job.id} title={job.title} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Section>

      {readiness && <ReadinessTable readiness={readiness} />}
    </>
  );
}

function JobLink({ id, title }: { id: string; title: string }) {
  return <Link href={`/candidate/jobs?id=${id}`} className="link" aria-label={`View and apply: ${title}`}>View and apply</Link>;
}

function Alerts({ alerts, alertsOn, ready }: { alerts: JobAlert[]; alertsOn: boolean; ready: boolean }) {
  return (
    <div className="space-y-3">
      {!alertsOn ? (
        <Notice tone="warn" title="Job alerts are off.">
          <p>To be told here when a job that suits you opens, turn them on under <Link href="/candidate/profile" className="link">Skills and certificates</Link>.</p>
        </Notice>
      ) : (
        !ready && (
          <Notice tone="warn" title="Your readiness is R1, so you will not get new alerts yet.">
            <p>Alerts start at R2. See the table below for what adds points.</p>
          </Notice>
        )
      )}
      {alerts.length === 0 ? (
        alertsOn && <Notice title="No alerts yet. They appear when an employer opens a job that suits you." />
      ) : (
        <>
          <TableScroll label="Job alerts">
            <table className="data-table min-w-160">
              <caption>Newest first. Closed jobs are removed.</caption>
              <thead>
                <tr>
                  <th scope="col">Job</th>
                  <th scope="col">Match when it opened</th>
                  <th scope="col">Location</th>
                  <th scope="col">Received</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map(({ job, ...alert }) => (
                  <tr key={alert.id}>
                    <th scope="row">
                      {job.title}
                      {!alert.read_at && <span className="ml-2 border border-good px-1 text-xs text-good">New</span>}
                      <span className="block text-xs font-normal">{job.company.name}</span>
                    </th>
                    <td>{alert.match_score === null ? "Same sector" : `${alert.match_score}%`}</td>
                    <td>{location(job)}</td>
                    <td>{formatDateTime(alert.created_at)}</td>
                    <td><JobLink id={job.id} title={job.title} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          {alerts.some((alert) => !alert.read_at) && (
            <ActionButton key={alerts[0].id} url="/api/candidate/alerts" label="Mark all as read" describe="job alerts" />
          )}
        </>
      )}
    </div>
  );
}

function ReadinessTable({ readiness }: { readiness: Readiness }) {
  const { code, label } = readinessLevel(readiness.readiness);
  return (
    <Section title="Your employability readiness">
      <div className="max-w-2xl">
        <FactTable
          caption={`${code}: ${label}, ${readiness.readiness} of 100 points`}
          facts={[
            ["Training completed", `${readiness.training_points} of 25`],
            ["Skills saved (6 points each, up to 5)", `${readiness.skill_points} of 30`],
            ["Qualification given", `${readiness.qualification_points} of 10`],
            ["Experience (5 points a year, up to 3)", `${readiness.experience_points} of 15`],
            ["A certificate added", `${readiness.certificate_points} of 10`],
            ["Proof of employment (5 attached, 10 verified)", `${readiness.proof_points} of 10`],
          ]}
        />
      </div>
    </Section>
  );
}
