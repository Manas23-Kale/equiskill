import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, Notice, PageHeading, PortalTag } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { loadOrSetup } from "@/lib/database";
import { getCandidateProfile } from "@/lib/portalData";
import { ProfileEditor } from "./ProfileEditor";

export const metadata: Metadata = { title: "Skills and sharing" };

export default function CandidateProfilePage() {
  return (
    <>
      <PageHeading title="Skills and sharing" tag={<PortalTag number="01" />}>
        Fill in your skills, from a resume if you like, and choose who can see them.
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
  const { data, setup } = await loadOrSetup(() => getCandidateProfile(session.profile_id));
  if (setup) return <Notice tone="warn" title={setup} />;
  return <ProfileEditor saved={data} />;
}
