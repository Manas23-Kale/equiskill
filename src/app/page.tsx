import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { TeamCredits } from "@/components/TeamCredits";
import { Loading, Notice, Section, TableScroll } from "@/components/ui";
import { formatSalaryRange } from "@/lib/format";
import { findJobs, type Job } from "@/lib/jobs";
import { STATES } from "@/lib/reference";

const PREVIEW_COUNT = 5;

export default function HomePage() {
  return (
    <>
      <Suspense fallback={null}>
        <AnnouncementBanner />
      </Suspense>
      <h1 className="text-2xl font-bold sm:text-3xl">Skill training outcomes, tracked beyond the certificate</h1>
      <p className="mt-2 max-w-3xl">
        EquiSkill follows what happens after skill training: who found work, in which sector, and whether they were still in work after
        3, 6 and 12 months. Candidates can also find jobs, apply, and see which skills to learn next.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/login" className="btn-accent">Log in</Link>
        <Link href="/register" className="btn-outline">Register</Link>
      </div>

      <Section title="Open jobs">
        <Suspense fallback={<Loading label="Loading open jobs" />}>
          <JobsPreview />
        </Suspense>
        <Link href="/jobs" className="btn-outline mt-3">View all open jobs</Link>
      </Section>

      <Section title="What is SIDH?">
        <div className="max-w-3xl space-y-2">
          <p>
            Skill India Digital Hub (SIDH) is the Government of India&apos;s online platform for skill training. People use it to find
            courses, keep their training records and look for work. Each learner who registers there gets an account of their own.
          </p>
          <p>
            If your training record is in EquiSkill, you can log in here with your SIDH ID. If not, you can{" "}
            <Link href="/register" className="link">register with your mobile number</Link>. EquiSkill is a separate project and is not
            connected to SIDH.
          </p>
          <p>
            <a href="https://www.skillindiadigital.gov.in" className="link" rel="noreferrer">Visit the official SIDH website</a>
          </p>
        </div>
      </Section>

      <Section title="Team and mentor">
        <TeamCredits />
      </Section>
    </>
  );
}

async function JobsPreview() {
  // New listings should show without a new deployment.
  await connection();
  let jobs: Job[];
  try {
    jobs = await findJobs({}, 0, PREVIEW_COUNT);
  } catch (error) {
    console.error("[home]", error);
    return <Notice tone="warn" title="Open jobs could not be loaded. Please try again later." />;
  }
  if (jobs.length === 0) return <Notice title="No jobs are open at present." />;

  return (
    <TableScroll label="Some open jobs">
      <table className="data-table min-w-140">
        <caption>Some open jobs and skilling programs</caption>
        <thead>
          <tr>
            <th scope="col">Title</th>
            <th scope="col">Company</th>
            <th scope="col">Location</th>
            <th scope="col">Monthly pay or stipend</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => (
            <tr key={job.id}>
              <th scope="row">{job.title}</th>
              <td>{job.company.name}</td>
              <td>{job.district}, {STATES[job.state] ?? job.state}</td>
              <td>{formatSalaryRange(job.min_salary, job.max_salary)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}
