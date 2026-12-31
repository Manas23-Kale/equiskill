import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageHeading } from "@/components/ui";
import { T } from "@/i18n/LocaleContext";
import { demoIsOn } from "@/lib/demo";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Register" };

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <>
      <PageHeading title={<T k="register" />}>
        <T k="reg.lead" />
      </PageHeading>
      <Suspense fallback={<Loading label={<T k="reg.loading" />} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/register">, "searchParams">) {
  const { role } = await searchParams;
  return <RegisterForm initialRole={role === "employer" ? "employer" : "candidate"} demo={demoIsOn()} />;
}
