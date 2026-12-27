import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Loading, PageHeading } from "@/components/ui";
import { getSession, PORTAL_PATHS, type Role } from "@/lib/auth";
import { demoIsOn } from "@/lib/demo";
import { LoginFlow } from "./LoginFlow";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <PageHeading title="Log in">
        {demoIsOn()
          ? "This is a mock login for the demonstration. It is not connected to Skill India Digital Hub."
          : "We will send a one-time password (OTP) to your registered contact. This login is not connected to Skill India Digital Hub."}
      </PageHeading>
      <Suspense fallback={<Loading label="Loading the login form" />}>
        <LoginGate searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function LoginGate({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const session = await getSession();
  if (session) redirect(PORTAL_PATHS[session.role]);

  // Portal links arrive as /login?role=employer, so that role is already chosen.
  const { role } = await searchParams;
  const known = typeof role === "string" && Object.hasOwn(PORTAL_PATHS, role);
  return <LoginFlow initialRole={known ? (role as Role) : null} demo={demoIsOn()} />;
}
