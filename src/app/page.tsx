import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { TeamCredits } from "@/components/TeamCredits";
import { Loading, Section } from "@/components/ui";
import { SHOW_LEADER_PORTRAIT } from "@/lib/brand";

const OUTCOMES: [title: string, text: string][] = [
  ["Finish", "Who completed the training, who left early, and in which sector and district."],
  ["Find work", "Who found a job, an apprenticeship or self-employment, with proof that a reviewer can check."],
  ["Stay in work", "Who is still working after 3, 6 and 12 months, and how the pay compares across sectors."],
  ["Learn next", "Which skills open jobs ask for, and which of them trained candidates do not have yet."],
];

export default function HomePage() {
  return (
    <>
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Skill training outcomes, tracked beyond the certificate</h1>
          <p className="mt-3">
            EquiSkill follows what happens after skill training: who found work, in which sector, and whether they were still in work
            after 3, 6 and 12 months. Candidates can also find jobs, apply, and see which skills to learn next.
          </p>
        </div>
        <Image
          src="/media/students-group.jpg"
          alt="Four students with books and a laptop, working together outdoors"
          width={1445}
          height={1088}
          sizes="(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw"
          loading="eager"
          className="h-auto w-full border border-line"
        />
      </div>

      <Section title="What is SIDH?">
        <div className="max-w-3xl space-y-2">
          <p>
            Skill India Digital Hub (SIDH) is the Government of India&apos;s online platform for skill training. People use it to find
            courses, keep their training records and look for work. Each learner who registers there gets an account of their own.
          </p>
          <p>
            If your training record is in EquiSkill, you can log in here with your SIDH ID. If not, you can register with your mobile
            number. EquiSkill is a separate project and is not connected to SIDH.
          </p>
          <p>
            <a href="https://www.skillindiadigital.gov.in" className="link" rel="noreferrer">Visit the official SIDH website</a>
          </p>
        </div>
      </Section>

      <Section title="Announcements">
        <Suspense fallback={<Loading label="Loading announcements" />}>
          <AnnouncementBar />
        </Suspense>
      </Section>

      <Section title="Skill training and outcomes">
        <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
          <div className="space-y-3">
            <p>
              In Maharashtra, the Skills, Employment, Entrepreneurship and Innovation Department leads the state&apos;s work on skill
              training. Its nodal agency, the Maharashtra State Skill Development Society, plans, coordinates and monitors skill training
              across the state, and the state&apos;s Mahaswayam portal brings training, jobs and support for new businesses together.
            </p>
            <p>
              A certificate shows that someone finished a course. It does not show whether the course led to work, whether the pay was
              fair, or whether the job lasted. Without those answers, it is hard to tell which courses to expand and which to change.
            </p>
            <p>
              EquiSkill is built to answer them. A learner&apos;s SIDH ID or registration ID ties the training record to later job
              applications, proof of employment and follow-up calls. Employers list jobs with the skills they need. Reviewers see
              results by state, sector, company and course, as totals that hide small groups.
            </p>
            <dl className="grid gap-3 sm:grid-cols-2">
              {OUTCOMES.map(([title, text]) => (
                <div key={title} className="border border-line border-t-4 border-t-accent p-3">
                  <dt className="font-bold">{title}</dt>
                  <dd className="mt-1 text-sm">{text}</dd>
                </div>
              ))}
            </dl>
            <p>
              Looking for work? See <Link href="/jobs" className="link">the Jobs page</Link>.
            </p>
          </div>
          <div className="space-y-4">
            <figure className="border border-line">
              <Image
                src="/media/exam-candidate.jpg"
                alt="Trainees in Skill India uniforms writing at their desks"
                width={1542}
                height={924}
                sizes="(min-width: 1024px) 480px, 100vw"
                className="h-auto w-full"
              />
              <figcaption className="bg-panel p-2 text-sm">Trainees in a skill training classroom</figcaption>
            </figure>
            {/* Needs clearance before a public launch: see src/lib/brand.ts. */}
            {SHOW_LEADER_PORTRAIT && (
              <Image
                src="/media/leader-portrait.jpg"
                alt="Portrait of a smiling man with a white beard, in an orange sleeveless jacket"
                width={604}
                height={507}
                sizes="(min-width: 1024px) 480px, 100vw"
                className="h-auto w-full border border-line"
              />
            )}
          </div>
        </div>
      </Section>

      <Section title="Team and mentor">
        <TeamCredits />
      </Section>
    </>
  );
}
