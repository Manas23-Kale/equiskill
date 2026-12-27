import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageHeading } from "@/components/ui";
import { demoIsOn } from "@/lib/demo";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Register" };

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <>
      <PageHeading title="Register">
        For candidates and employers without a SIDH ID. New accounts are marked as unverified until a reviewer checks them.
      </PageHeading>
      <Suspense fallback={<Loading label="Loading the registration form" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/register">, "searchParams">) {
  const { role } = await searchParams;
  return <RegisterForm initialRole={role === "employer" ? "employer" : "candidate"} demo={demoIsOn()} />;
}
