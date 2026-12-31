import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionTabs } from "@/components/SectionTabs";
import { FactTable, Loading, Notice, PageHeading, PortalTag } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { getCompanyFile } from "@/lib/company";
import { loadOrSetup } from "@/lib/database";
import { demoIsOn } from "@/lib/demo";
import { storageBucket } from "@/lib/proofStorage";
import { REGISTRATION_TYPES, STATES } from "@/lib/reference";
import { CompanyDetailsForm } from "./CompanyDetailsForm";
import { DocumentsPanel } from "./DocumentsPanel";

export const metadata: Metadata = { title: "Company verification" };

export default function CompanyVerificationPage() {
  return (
    <>
      <PageHeading title="Company verification" tag={<PortalTag number="02" />}>
        A reviewer checks your registration number and legal documents before your company can publish.
      </PageHeading>
      <SectionTabs portal="employer" current="/employer/verification" />
      <Suspense fallback={<Loading label="Loading your company's details" />}>
        <Verification />
      </Suspense>
    </>
  );
}

async function Verification() {
  const companyId = (await requirePortalSession("employer")).company_id;
  if (!companyId) return <Notice tone="warn" title="No company is linked to this login." />;
  const { data: file, setup } = await loadOrSetup(() => getCompanyFile(companyId));
  if (setup !== null) return <Notice tone="warn" title={setup} />;
  if (!file) return <Notice tone="warn" title="Your company was not found." />;
  const { company, review, documents, status } = file;
  const ready = documents.length > 0 && !!review?.registration_number;

  return (
    <div className="space-y-6">
      {status === "verified" ? (
        <Notice tone="good" title="Verified"><p>Your company can publish jobs and courses, and search for candidates.</p></Notice>
      ) : status === "rejected" ? (
        <Notice tone="bad" title="Not approved">
          <p className="break-words">Reason: {review?.rejection_reason}</p>
          <p className="mt-1">Correct the details or documents, then choose Send for review again.</p>
        </Notice>
      ) : (
        <Notice tone="warn" title="Pending verification">
          <p>{ready ? "A reviewer will check your details. You do not need to do anything else." : "To be reviewed, add your registration number and at least one legal document."}</p>
        </Notice>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {status === "verified" ? (
          <FactTable
            caption="Company details"
            facts={[
              ["Company", company.name],
              ["Sector", company.sector],
              ["Location", `${company.district}, ${STATES[company.state] ?? company.state}`],
              ["Registration", review?.registration_number ? <>{REGISTRATION_TYPES[review.registration_type ?? "other"]}: <span className="font-mono">{review.registration_number}</span></> : "Not recorded"],
            ]}
          />
        ) : (
          <CompanyDetailsForm
            company={company}
            registration={{ type: review?.registration_type ?? "", number: review?.registration_number ?? "" }}
            rejected={status === "rejected"}
          />
        )}
        <DocumentsPanel documents={documents} canChange={status !== "verified"} storageOn={storageBucket() !== null} demo={demoIsOn()} />
      </div>
    </div>
  );
}
