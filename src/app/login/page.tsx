import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Loading, PageHeading } from "@/components/ui";
import { getSession, PORTAL_PATHS } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <PageHeading title="Log in">Use your SIDH ID and a one-time password (OTP). This is a mock login for the demonstration.</PageHeading>
      <Suspense fallback={<Loading label="Loading the login form" />}>
        <LoginGate />
      </Suspense>
    </>
  );
}

async function LoginGate() {
  const session = await getSession();
  if (session) redirect(PORTAL_PATHS[session.role]);
  return <LoginForm />;
}
