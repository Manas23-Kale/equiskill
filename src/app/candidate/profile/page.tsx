import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, Notice, PageHeading, PortalTag, Section } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { getCandidateProfile, getCertificates, phoneIsProven, PROVE_PHONE_FIRST } from "@/lib/portalData";
import { storageBucket } from "@/lib/proofStorage";
import { CertificatesPanel } from "./CertificatesPanel";
import { ProfileEditor } from "./ProfileEditor";

export const metadata: Metadata = { title: "Skills and certificates" };

export default function CandidateProfilePage() {
  return (
    <>
      <PageHeading title="Skills and certificates" tag={<PortalTag number="01" />}>
        Fill in your skills, from a resume if you like, add certificates, and choose who can see them.
      </PageHeading>
      <SectionTabs portal="candidate" current="/candidate/profile" />
      <Suspense fallback={<Loading label="Loading your skills profile" />}>
        <Editor />
      </Suspense>
    </>
  );
}

async function Editor() {
  const session = await requirePortalSession("candidate");
  const { data, setup } = await loadOrSetup(() =>
    Promise.all([getCandidateProfile(session.profile_id), getCertificates(session.profile_id), phoneIsProven(session.profile_id)]),
  );
  if (setup !== null) return <Notice tone="warn" title={setup} />;
  const [profile, certificates, proven] = data;
  return (
    <>
      <ProfileEditor saved={profile} phoneProblem={proven ? undefined : PROVE_PHONE_FIRST} />
      <div id="certificates">
        <Section title="Certificates">
          <CertificatesPanel
            certificates={certificates.map(({ storage_path: path, ...item }) => ({ ...item, stored: path !== null }))}
            storageOn={storageBucket() !== null}
          />
        </Section>
      </div>
    </>
  );
}
