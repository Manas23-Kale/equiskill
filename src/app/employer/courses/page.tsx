import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionTabs } from "@/components/SectionTabs";
import { Loading, Notice, PageHeading, PortalTag } from "@/components/ui";
import { requirePortalSession } from "@/lib/auth";
import { getCompanyFile } from "@/lib/company";
import { getCompanyCourses } from "@/lib/courses";
import { loadOrSetup } from "@/lib/database";
import { cleanText } from "@/lib/input";
import { CourseManager } from "./CourseManager";

export const metadata: Metadata = { title: "Courses" };

export default function CoursesPage({ searchParams }: PageProps<"/employer/courses">) {
  return (
    <>
      <PageHeading title="Courses" tag={<PortalTag number="02" />}>
        Tell candidates about courses on your own website. EquiSkill keeps the details and a link, not the course.
      </PageHeading>
      <SectionTabs portal="employer" current="/employer/courses" />
      <Suspense fallback={<Loading label="Loading your courses" />}>
        <Courses searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Courses({ searchParams }: Pick<PageProps<"/employer/courses">, "searchParams">) {
  const companyId = (await requirePortalSession("employer")).company_id;
  if (!companyId) return <Notice tone="warn" title="No company is linked to this login, so it cannot launch courses." />;
  const { data, setup } = await loadOrSetup(() => Promise.all([getCompanyFile(companyId), getCompanyCourses(companyId)]));
  if (setup !== null) return <Notice tone="warn" title={setup} />;
  const [file, courses] = data;
  if (!file) return <Notice tone="warn" title="Your company was not found." />;
  const skill = cleanText((await searchParams).skill, 2, 50);
  return <CourseManager courses={courses} sector={file.company.sector} verified={file.company.verified} skill={skill} />;
}
