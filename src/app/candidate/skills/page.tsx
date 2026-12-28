import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CourseLink } from "@/components/CourseLink";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, Notice, PageHeading, PortalTag, Section, TableScroll } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import type { PublicCourse } from "@/lib/courses";
import { getSkillGaps } from "@/lib/jobs";
import { getCandidateProfile, getCandidateRecord } from "@/lib/portalData";
import { STATES } from "@/lib/reference";

export const metadata: Metadata = { title: "Skill gaps and courses" };

const MAX_SHOWN = 12;

export default function SkillGapsPage() {
  return (
    <>
      <PageHeading title="Skill gaps and courses" tag={<PortalTag number="01" />}>Your saved skills, compared with what open jobs in your sector ask for.</PageHeading>
      <SectionTabs portal="candidate" current="/candidate/skills" />
      <Suspense fallback={<Loading label="Comparing your skills with open jobs" />}>
        <SkillGaps />
      </Suspense>
    </>
  );
}

async function SkillGaps() {
  const session = await requirePortalSession("candidate");
  const [record, saved] = await Promise.all([
    getCandidateRecord(session.profile_id),
    loadOrSetup(() => getCandidateProfile(session.profile_id)),
  ]);
  if (saved.setup !== null) return <Notice tone="warn" title={saved.setup} />;
  const sector = record?.outcome?.sector;
  if (!sector) return <Notice title="No sector is recorded for you yet, so there is nothing to compare." />;

  const { jobCount, rows, programs, courses } = await getSkillGaps(sector, saved.data?.skills ?? []);
  if (rows.length === 0) return <Notice title={`No open ${sector} jobs list the skills they need at present.`} />;
  const shown = rows.slice(0, MAX_SHOWN);
  const owned = shown.filter((row) => row.owned).length;

  return (
    <>
      {!saved.data?.skills.length && (
        <Notice tone="warn" title="You have not saved any skills yet, so every skill shows as a gap.">
          <p><Link href="/candidate/profile" className="link">Add your skills</Link></p>
        </Notice>
      )}
      <Section title={`Skills asked for in ${sector}`}>
        <p className="mb-2 text-sm">
          You list {owned} of the {shown.length} skills below. They come from {jobCount} open jobs on this site, not from a labour market
          survey.
        </p>
        <TableScroll label="Skills asked for">
          <table className="data-table">
            <caption>Most requested first</caption>
            <thead>
              <tr>
                <th scope="col">Skill</th>
                <th scope="col">Jobs asking for it</th>
                <th scope="col">Your profile</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.skill}>
                  <th scope="row">{row.skill}</th>
                  <td>{row.jobs} of {jobCount} ({Math.round((row.jobs / jobCount) * 100)}%)</td>
                  <td className={row.owned ? "text-good" : "font-semibold text-warn"}>{row.owned ? "Listed" : "Gap"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </Section>

      <Section title="Recommended courses">
        {courses.length > 0 && <CourseTable courses={courses} />}
        {programs.length === 0 ? (
          courses.length === 0 && <Notice title="No open course or skilling program teaches your missing skills at present." />
        ) : (
          <TableScroll label="Recommended courses">
            <table className="data-table min-w-140">
              <caption>Open skilling programs that teach a skill you are missing</caption>
              <thead>
                <tr>
                  <th scope="col">Program</th>
                  <th scope="col">Teaches</th>
                  <th scope="col">Location</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {programs.map(({ job, teaches }) => (
                  <tr key={job.id}>
                    <th scope="row">
                      {job.title}
                      <span className="block text-xs font-normal">{job.company.name}</span>
                    </th>
                    <td>{teaches.join(", ")}</td>
                    <td>{job.district}, {STATES[job.state] ?? job.state}</td>
                    <td>
                      <Link
                        href={`/candidate/jobs?${new URLSearchParams({ search: job.title, type: "program" })}`}
                        className="link"
                        aria-label={`View and apply: ${job.title}`}
                      >
                        View and apply
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
        <p className="mt-3 text-sm">
          Finished a course? <Link href="/candidate/profile#certificates" className="link">Add its certificate</Link> and save the new skill.
        </p>
      </Section>
    </>
  );
}

function CourseTable({ courses }: { courses: { course: PublicCourse; teaches: string[] }[] }) {
  return (
    <div className="mb-5">
      <TableScroll label="Courses on employers' websites">
        <table className="data-table min-w-200">
          <caption>Courses on employers&apos; own websites that teach a skill you are missing</caption>
          <thead>
            <tr>
              <th scope="col">Course</th>
              <th scope="col">Teaches</th>
              <th scope="col">What you will get</th>
              <th scope="col">Level and duration</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {courses.map(({ course, teaches }) => (
              <tr key={course.id}>
                <th scope="row">
                  {course.title}
                  <span className="block text-xs font-normal">{course.company.name}</span>
                  <span className="block text-xs font-normal">{course.description}</span>
                </th>
                <td>{teaches.join(", ")}</td>
                <td><ul className="list-disc pl-4 text-xs">{course.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul></td>
                <td>{course.level}, {course.duration}</td>
                <td><CourseLink id={course.id} url={course.url} title={course.title} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="mt-2 text-sm text-muted">These links leave EquiSkill. The employer runs the course and its website.</p>
    </div>
  );
}
