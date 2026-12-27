import type { Metadata } from "next";
import { Suspense } from "react";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { JobsTable } from "@/components/JobsTable";
import { FactTable, Loading, MilestoneTags, Notice, PageHeading, PortalTag, Section } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { formatDate, formatInr } from "@/lib/format";
import { illustrativeStage } from "@/lib/outcomes";
import { getCandidateRecord } from "@/lib/portalData";
import { EMPLOYMENT_LABELS, FEEDBACK_LABELS, GRADUATE_LABELS, STATES } from "@/lib/reference";
import { ProofDemo } from "./ProofDemo";
import { ReadinessPanel } from "./ReadinessPanel";

export const metadata: Metadata = { title: "Candidate portal" };

export default function CandidatePage() {
  return (
    <>
      <Suspense fallback={null}>
        <AnnouncementBanner />
      </Suspense>
      <PageHeading title="Candidate portal" tag={<PortalTag number="01" />}>Your training record, employment outcome and matching jobs.</PageHeading>
      <Suspense fallback={<Loading label="Loading your record" />}>
        <CandidateRecord />
      </Suspense>
    </>
  );
}

async function CandidateRecord() {
  const session = await requirePortalSession("candidate");
  const record = await getCandidateRecord(session.profile_id);
  if (!record) return <Notice tone="warn" title="Your profile was not found. Please log out and log in again." />;

  const { profile, outcome } = record;
  const stateName = (code: string | null) => (code ? (STATES[code] ?? code) : "Not recorded");

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <FactTable
          caption="Your profile"
          facts={[
            ["Name", profile.full_name],
            ["SIDH ID", profile.sidh_id],
            ["Email", profile.email],
            ["Primary phone", profile.primary_phone ?? "Not recorded"],
            ["Secondary phone", profile.secondary_phone ?? "Not recorded"],
            ["District", profile.district ?? "Not recorded"],
            ["State or UT", stateName(profile.state)],
            ["Registered on", formatDate(profile.created_at)],
          ]}
        />
        {outcome ? (
          <FactTable
            caption="Training and employment outcome"
            facts={[
              ["Training centre", outcome.training_provider],
              ["Sector", outcome.sector],
              ["Training status", GRADUATE_LABELS[outcome.graduate_status] ?? outcome.graduate_status],
              ["Employment status", EMPLOYMENT_LABELS[outcome.employment_status] ?? outcome.employment_status],
              ["Employer", outcome.company?.name ?? "None recorded"],
              ["Monthly pay", formatInr(outcome.monthly_salary)],
              ["Months in work", outcome.retention_months],
              ["Location", `${outcome.district}, ${stateName(outcome.state)}`],
            ]}
          />
        ) : (
          <Notice title="No training or employment outcome is recorded yet." />
        )}
      </div>

      {outcome && (
        <>
          <Section title="Follow-up at 3, 6 and 12 months">
            <p className="mb-2 text-sm">Milestones count your months in work.</p>
            <MilestoneTags outcome={outcome} inline />
            <p className="mt-2 text-sm">
              Latest follow-up: <strong>{FEEDBACK_LABELS[outcome.feedback_status] ?? outcome.feedback_status}</strong>.
              Last contact: <strong>{formatDate(outcome.last_feedback_date)}</strong>.
            </p>
          </Section>

          <Section title="Skill readiness">
            <ReadinessPanel sector={outcome.sector} />
          </Section>

          <Section title="Proof of employment">
            <ProofDemo recordedStage={illustrativeStage(outcome)} />
          </Section>

          <Section title="Matching open jobs">
            <JobsTable
              query={new URLSearchParams({ state: outcome.state, sector: outcome.sector }).toString()}
              caption={`Open jobs in ${stateName(outcome.state)}, ${outcome.sector}`}
            />
          </Section>
        </>
      )}
    </>
  );
}
