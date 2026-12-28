import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { ApplicationCounts } from "@/components/ApplicationCounts";
import { SectionTabs } from "@/components/SectionTabs";
import { FactTable, Loading, MilestoneTags, Notice, PageHeading, PortalTag, Section } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { getMyApplications } from "@/lib/applications";
import { loadOrSetup } from "@/lib/database";
import { formatDate, formatInr } from "@/lib/format";
import { getCandidateRecord, getProofs, isUnverifiedAccount } from "@/lib/portalData";
import { EMPLOYMENT_LABELS, FEEDBACK_LABELS, GRADUATE_LABELS, STATES } from "@/lib/reference";
import { storageBucket } from "@/lib/proofStorage";
import { ProofPanel } from "./ProofPanel";

export const metadata: Metadata = { title: "Candidate portal" };

export default function CandidatePage() {
  return (
    <>
      <Suspense fallback={null}>
        <AnnouncementBanner />
      </Suspense>
      <PageHeading title="Candidate portal" tag={<PortalTag number="01" />}>Your training record, applications and employment outcome.</PageHeading>
      <SectionTabs portal="candidate" current="/candidate" />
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
  const [unverified, applications, proof] = await Promise.all([
    isUnverifiedAccount(session.profile_id),
    loadOrSetup(() => getMyApplications(session.profile_id)),
    loadOrSetup(async () => (outcome ? getProofs(outcome.id) : null)),
  ]);
  const stateName = (code: string | null) => (code ? (STATES[code] ?? code) : "Not recorded");

  return (
    <>
      {unverified && (
        <div className="mb-5">
          <Notice tone="warn" title="Unverified account">
            <p>You entered these details yourself. They stay marked as unverified until a reviewer checks them.</p>
          </Notice>
        </div>
      )}
      <Section title="Your job applications">
        {applications.data ? <ApplicationCounts applications={applications.data} /> : <Notice tone="warn" title={applications.setup ?? ""} />}
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={outcome ? `/candidate/jobs?${new URLSearchParams({ state: outcome.state, sector: outcome.sector })}` : "/candidate/jobs"} className="btn">
            Find matching jobs
          </Link>
          <Link href="/candidate/applications" className="btn-outline">View my applications</Link>
        </div>
      </Section>

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-2">
        <FactTable
          caption="Your profile"
          facts={[
            ["Name", profile.full_name],
            ["SIDH or registration ID", profile.sidh_id],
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

          <Section title="Proof of employment">
            {proof.data ? (
              <ProofPanel
                stage={proof.data.stage}
                proofs={proof.data.proofs.map(({ storage_path: path, ...item }) => ({ ...item, stored: path !== null }))}
                storageOn={storageBucket() !== null}
              />
            ) : (
              <Notice tone="warn" title={proof.setup ?? "Proof cannot be attached yet."} />
            )}
          </Section>
        </>
      )}
    </>
  );
}
