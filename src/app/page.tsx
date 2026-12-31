import { ArrowRight, BookOpen, Briefcase, CalendarCheck, GraduationCap, Hourglass, Sprout, Trophy } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { AnimatedButton } from "@/components/AnimatedButton";
import { OutcomeStepCard, type OutcomeStep } from "@/components/OutcomeStepCard";
import { TeamCredits } from "@/components/TeamCredits";
import { Section } from "@/components/ui";
import { SHOW_LEADER_PORTRAIT } from "@/lib/brand";

const HIGHLIGHTS: [title: string, text: string][] = [
  ["Outcome verification", "reviewers check offer letters and salary slips."],
  ["Sector and role matching", "candidates see the open jobs that suit them best."],
  ["Skill progression", "each match shows which skills are still missing."],
];

const STEPS: OutcomeStep[] = [
  {
    badge: "01",
    title: "Finish",
    text: "Who completed the training, who left early, and in which sector and district.",
    icon: GraduationCap,
    footer: "Your training record",
  },
  {
    badge: "02",
    title: "Find work",
    text: "Who found a job, an apprenticeship or self-employment, with proof that a reviewer can check.",
    icon: Briefcase,
    footer: "Open jobs",
  },
  {
    badge: "03",
    title: "Stay in work",
    text: "Who is still working after 3, 6 and 12 months, and how the pay compares across sectors.",
    icon: CalendarCheck,
    footer: "Follow-up schedule",
  },
  {
    badge: "04",
    title: "Learn next",
    text: "Which skills open jobs ask for, and which of them trained candidates do not have yet.",
    icon: BookOpen,
    footer: "Your skill gaps",
  },
];

const FOLLOW_UPS: OutcomeStep[] = [
  {
    badge: "03 MO",
    title: "3 months",
    text: "Did the candidate start work, and are they still in it?",
    icon: Sprout,
    footer: "Early placement",
  },
  {
    badge: "06 MO",
    title: "6 months",
    text: "Is the work continuing, and has the pay changed?",
    icon: Hourglass,
    footer: "Job stability",
  },
  {
    badge: "12 MO",
    title: "12 months",
    text: "Is the candidate still in work after a year?",
    icon: Trophy,
    footer: "Long-term outcome",
  },
];

export default function HomePage() {
  return (
    <>
      <div className="grid items-center gap-6 md:grid-cols-2 lg:gap-10">
        {/* As tall as the photo, with the button at the bottom. */}
        <div className="flex flex-col items-start self-stretch">
          <h1 className="text-2xl font-bold sm:text-3xl">Skill training outcomes, tracked beyond the certificate</h1>
          <p className="mt-3">
            EquiSkill follows what happens after skill training: who found work, in which sector, and whether they were still in work
            after 3, 6 and 12 months.
          </p>
          <dl className="mt-4 mb-6 space-y-2 text-sm">
            {HIGHLIGHTS.map(([title, text]) => (
              <div key={title} className="border-l-2 border-accent pl-3">
                <dt className="inline font-semibold">{title}: </dt>
                <dd className="inline">{text}</dd>
              </div>
            ))}
          </dl>
          <AnimatedButton href="/jobs" className="mt-auto">Explore jobs</AnimatedButton>
        </div>
        <Image
          src="/media/youth-group.jpg"
          alt="Young people and older villagers sitting together, looking at a laptop"
          width={800}
          height={457}
          sizes="(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw"
          preload
          fetchPriority="high"
          className="h-auto w-full rounded-lg border border-line"
        />
      </div>

      <Section title="What is SIDH?" spacious>
        <div className="grid items-center gap-6 md:grid-cols-[18rem_minmax(0,1fr)] md:gap-10 lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-14">
          <div className="space-y-2">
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
          {/* On the left from tablets up, below the text on phones. The file is 540 pixels wide, so it is never shown wider than 384. */}
          <Image
            src="/media/students-steps.jpg"
            alt="Five students sitting on campus steps, talking and looking at a laptop"
            width={540}
            height={360}
            sizes="(min-width: 1024px) 384px, (min-width: 768px) 288px, (min-width: 416px) 384px, 100vw"
            className="h-auto w-full max-w-96 rounded-lg border border-line md:order-first"
          />
        </div>
      </Section>

      <Section title="Skill training and outcomes" spacious>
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
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => <li key={step.badge} className="flex flex-col"><OutcomeStepCard {...step} /></li>)}
        </ol>
      </Section>

      <Section title="Follow-up at 3, 6 and 12 months" spacious>
        <p>What each follow-up checks, counted in months in work.</p>
        <ol className="mt-5 grid gap-3 md:grid-cols-3 md:gap-12">
          {FOLLOW_UPS.map((step, index) => (
            <li key={step.badge} className="relative flex flex-col">
              <OutcomeStepCard {...step} />
              {/* Sits in the gap between two cards: beside the card in a row, and below it on phones. */}
              {index < FOLLOW_UPS.length - 1 && (
                <span aria-hidden="true" className="mt-3 flex items-center justify-center text-link md:absolute md:inset-y-0 md:left-full md:mt-0 md:w-12">
                  <ArrowRight className="size-6 rotate-90 md:rotate-0" />
                </span>
              )}
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Mentor and Team" spacious>
        <TeamCredits />
      </Section>
    </>
  );
}
