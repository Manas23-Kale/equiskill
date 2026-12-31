import { Check, Circle, CircleAlert, Info, LoaderCircle, Minus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { milestones, type MilestoneState, type OutcomeFacts, type VerificationStage, VERIFICATION_STAGES } from "@/lib/outcomes";

/** Plain numbered label used to tell the portals apart. */
export function PortalTag({ number }: { number: string }) {
  return <span className="inline-block border-2 border-link px-2 py-0.5 text-xs font-bold text-link">Portal {number}</span>;
}

export function PageHeading({ title, tag, children }: { title: string; tag?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm">
        <ol className="flex flex-wrap gap-2">
          <li><Link href="/" className="link">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{title}</li>
        </ol>
      </nav>
      {tag}
      <h1 className="text-2xl font-bold">{title}</h1>
      {children && <p className="mt-1 mb-5 max-w-3xl text-muted">{children}</p>}
    </>
  );
}

/** "spacious" is for long reading pages with a large page title, such as the home page. */
export function Section({ title, spacious, children }: { title: string; spacious?: boolean; children: ReactNode }) {
  return (
    <section className={spacious ? "mt-12" : "mt-7"}>
      <h2 className={`border-b-2 border-link pb-1 text-xl font-bold ${spacious ? "mb-5 sm:text-[1.625rem] sm:leading-9" : "mb-3"}`}>{title}</h2>
      {children}
    </section>
  );
}

/** Wide tables scroll inside this region, which is focusable for keyboard users. */
export function TableScroll({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto">
      {children}
    </div>
  );
}

/** A two-column table of facts about one record. */
export function FactTable({ caption, facts }: { caption: string; facts: [label: string, value: ReactNode][] }) {
  return (
    <table className="data-table">
      <caption>{caption}</caption>
      <tbody>
        {facts.map(([label, value]) => (
          <tr key={label}>
            <th scope="row" className="w-2/5">{label}</th>
            <td className="break-words">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const TONES = {
  neutral: { icon: Info, border: "border-line", text: "text-ink" },
  good: { icon: Check, border: "border-good", text: "text-good" },
  warn: { icon: CircleAlert, border: "border-warn", text: "text-warn" },
  bad: { icon: CircleAlert, border: "border-bad", text: "text-bad" },
} satisfies Record<string, { icon: LucideIcon; border: string; text: string }>;
export type Tone = keyof typeof TONES;

export function Notice({ tone = "neutral", title, children }: { tone?: Tone; title?: string; children?: ReactNode }) {
  const { icon: Icon, border, text } = TONES[tone];
  return (
    <div className={`flex gap-2.5 border border-l-4 bg-panel p-3 text-sm ${border}`}>
      <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${text}`} />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-2 border border-line bg-panel p-4 text-sm">
      <LoaderCircle aria-hidden="true" className="spin size-4" />
      {label}
    </p>
  );
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert">
      <Notice tone="bad" title="This information could not be loaded.">
        <p>{message}</p>
        {onRetry && (
          <button type="button" className="btn-outline mt-2" onClick={onRetry}>
            Try again
          </button>
        )}
      </Notice>
    </div>
  );
}

function Badge({ icon: Icon, tone, children }: { icon: LucideIcon; tone: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 border bg-page px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tone}`}>
      <Icon aria-hidden="true" className="size-3" />
      {children}
    </span>
  );
}

const MILESTONE_STYLE: Record<MilestoneState, { label: string; icon: LucideIcon; tone: string }> = {
  reached: { label: "Reached", icon: Check, tone: "border-good text-good" },
  upcoming: { label: "Upcoming", icon: Circle, tone: "border-line text-ink" },
  not_reached: { label: "Not reached", icon: Minus, tone: "border-warn text-warn" },
};

/** One tag per milestone: stacked for table cells, or in a row. */
export function MilestoneTags({ outcome, inline }: { outcome: OutcomeFacts; inline?: boolean }) {
  return (
    <ul className={`flex items-start ${inline ? "flex-wrap gap-2" : "flex-col gap-1"}`}>
      {milestones(outcome).map(({ months, state }) => {
        const { label, icon, tone } = MILESTONE_STYLE[state];
        return (
          <li key={months}>
            <Badge icon={icon} tone={tone}>{months} months: {label}</Badge>
          </li>
        );
      })}
    </ul>
  );
}

export function StageBadge({ stage }: { stage: VerificationStage }) {
  const step = VERIFICATION_STAGES.indexOf(stage) + 1;
  const done = step === VERIFICATION_STAGES.length;
  return (
    <Badge icon={done ? Check : Circle} tone={done ? "border-good text-good" : "border-line text-ink"}>
      {step}/{VERIFICATION_STAGES.length} {stage}
    </Badge>
  );
}
