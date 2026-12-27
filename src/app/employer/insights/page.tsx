import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionTabs } from "@/components/SectionTabs";
import { SectorFilter, SkillInsights } from "@/components/SkillInsights";
import { Loading, PageHeading, PortalTag } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { cleanSector } from "@/lib/input";

export const metadata: Metadata = { title: "Skill demand" };

export default function EmployerInsightsPage({ searchParams }: PageProps<"/employer/insights">) {
  return (
    <>
      <PageHeading title="Skill demand" tag={<PortalTag number="02" />}>What open jobs ask for, and where candidates fall short.</PageHeading>
      <SectionTabs portal="employer" current="/employer/insights" />
      <Suspense fallback={<Loading label="Loading skill demand" />}>
        <Insights searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Insights({ searchParams }: Pick<PageProps<"/employer/insights">, "searchParams">) {
  await requirePortalSession("employer");
  const sector = cleanSector((await searchParams).sector);
  return (
    <>
      <SectorFilter action="/employer/insights" sector={sector} />
      <SkillInsights sector={sector} />
    </>
  );
}
