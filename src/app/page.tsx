import { ArrowRight, BookOpen, Briefcase, CalendarCheck, GraduationCap, Hourglass, Sprout, Trophy } from "lucide-react";
import Link from "next/link";
import { AnimatedButton } from "@/components/AnimatedButton";
import { LocalImage } from "@/components/LocalImage";
import { OutcomeStepCard } from "@/components/OutcomeStepCard";
import { TeamCredits } from "@/components/TeamCredits";
import { Section } from "@/components/ui";
import { T } from "@/i18n/LocaleContext";
import { SHOW_LEADER_PORTRAIT } from "@/lib/brand";

const HIGHLIGHTS = [["home.verify", "home.verifyText"], ["home.match", "home.matchText"], ["home.progress", "home.progressText"]] as const;

const STEPS = [
  { badge: "01", step: "step1", icon: GraduationCap },
  { badge: "02", step: "step2", icon: Briefcase },
  { badge: "03", step: "step3", icon: CalendarCheck },
  { badge: "04", step: "step4", icon: BookOpen },
] as const;

const FOLLOW_UPS = [
  { months: 3, step: "follow3", icon: Sprout },
  { months: 6, step: "follow6", icon: Hourglass },
  { months: 12, step: "follow12", icon: Trophy },
] as const;

export default function HomePage() {
  return (
    <>
      <div className="grid items-center gap-6 md:grid-cols-2 lg:gap-10">
        {/* As tall as the photo, with the button at the bottom. */}
        <div className="flex flex-col items-start self-stretch">
          <h1 className="text-2xl font-bold text-balance sm:text-3xl"><T k="home.title" /></h1>
          <p className="mt-3"><T k="home.lead" /></p>
          <dl className="mt-4 mb-6 space-y-2 text-sm">
            {HIGHLIGHTS.map(([title, text]) => (
              <div key={title} className="border-l-2 border-accent pl-3">
                <dt className="inline font-semibold"><T k={title} />: </dt>
                <dd className="inline"><T k={text} /></dd>
              </div>
            ))}
          </dl>
          <AnimatedButton href="/jobs" className="mt-auto"><T k="home.explore" /></AnimatedButton>
        </div>
        <LocalImage
          src="/media/youth-group.jpg"
          altKey="home.heroAlt"
          width={800}
          height={457}
          sizes="(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw"
          preload
          fetchPriority="high"
          className="h-auto w-full rounded-lg border border-line"
        />
      </div>

      <Section title={<T k="sidh.title" />} spacious>
        <div className="grid items-center gap-6 md:grid-cols-[18rem_minmax(0,1fr)] md:gap-10 lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-14">
          <div className="space-y-2">
            <p><T k="sidh.p1" /></p>
            <p><T k="sidh.p2" /></p>
            <p>
              <a href="https://www.skillindiadigital.gov.in" className="link" rel="noreferrer"><T k="sidh.link" /></a>
            </p>
          </div>
          {/* On the left from tablets up, below the text on phones. The file is 540 pixels wide, so it is never shown wider than 384. */}
          <LocalImage
            src="/media/students-steps.jpg"
            altKey="sidh.alt"
            width={540}
            height={360}
            sizes="(min-width: 1024px) 384px, (min-width: 768px) 288px, (min-width: 416px) 384px, 100vw"
            className="h-auto w-full max-w-96 rounded-lg border border-line md:order-first"
          />
        </div>
      </Section>

      <Section title={<T k="outcomes.title" />} spacious>
        <div className="grid items-start gap-6 md:grid-cols-[3fr_2fr]">
          <div className="space-y-3">
            <p><T k="outcomes.p1" /></p>
            <p><T k="outcomes.p2" /></p>
            <p><T k="outcomes.p3" /></p>
            <p><T k="outcomes.jobs" values={{ link: <Link href="/jobs" className="link"><T k="outcomes.jobsLink" /></Link> }} /></p>
          </div>
          <div className="space-y-4">
            <figure className="border border-line">
              <LocalImage
                src="/media/exam-candidate.jpg"
                altKey="outcomes.photoAlt"
                width={1542}
                height={924}
                sizes="(min-width: 1280px) 490px, (min-width: 768px) 40vw, 100vw"
                className="h-auto w-full"
              />
              <figcaption className="bg-panel p-2 text-sm"><T k="outcomes.photoCaption" /></figcaption>
            </figure>
            {/* Needs clearance before a public launch: see src/lib/brand.ts. */}
            {SHOW_LEADER_PORTRAIT && (
              <LocalImage
                src="/media/leader-portrait.jpg"
                altKey="outcomes.portraitAlt"
                width={604}
                height={507}
                sizes="(min-width: 1280px) 490px, (min-width: 768px) 40vw, 100vw"
                className="h-auto w-full border border-line"
              />
            )}
          </div>
        </div>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ badge, step, icon }) => (
            <li key={step} className="flex flex-col">
              <OutcomeStepCard badge={badge} title={<T k={`${step}.title`} />} text={<T k={`${step}.text`} />} icon={icon} footer={<T k={`${step}.footer`} />} />
            </li>
          ))}
        </ol>
      </Section>

      <Section title={<T k="follow.title" />} spacious>
        <p><T k="follow.lead" /></p>
        <ol className="mt-5 grid gap-3 md:grid-cols-3 md:gap-12">
          {FOLLOW_UPS.map(({ months, step, icon }, index) => (
            <li key={step} className="relative flex flex-col">
              <OutcomeStepCard
                badge={<T k="follow.badge" values={{ n: String(months).padStart(2, "0") }} />}
                title={<T k="follow.months" values={{ n: months }} />}
                text={<T k={`${step}.text`} />}
                icon={icon}
                footer={<T k={`${step}.footer`} />}
              />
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

      <Section title={<T k="team.title" />} spacious>
        <TeamCredits />
      </Section>
    </>
  );
}
