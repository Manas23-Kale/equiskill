import Link from "next/link";
import { Suspense } from "react";
import { DisplayControls } from "@/components/DisplayControls";
import { LogoutButton } from "@/components/LogoutButton";
import { NavLinks } from "@/components/NavLinks";
import { getSession } from "@/lib/auth";
import { demoIsOn } from "@/lib/demo";
import { LAST_UPDATED } from "@/lib/reference";

export function SiteHeader() {
  return (
    <header className="on-navy bg-navy text-on-navy">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs">
        <a href="#main" className="py-1 underline underline-offset-2">
          Skip to main content
        </a>
        <DisplayControls />
      </div>
      <div aria-hidden="true">
        <div className="h-1 bg-[#ff9933]" />
        <div className="h-1 bg-white" />
        <div className="h-1 bg-[#138808]" />
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4">
        <div>
          <Link href="/" className="text-2xl font-bold sm:text-3xl">
            EquiSkill
          </Link>
          <p className="text-sm">Skill and Employment Outcome Intelligence Platform</p>
        </div>
        <div className="flex min-h-8 flex-wrap items-center gap-3 text-sm">
          <Suspense fallback={null}>
            <SessionStatus />
          </Suspense>
        </div>
      </div>
      <NavLinks />
    </header>
  );
}

async function SessionStatus() {
  const session = await getSession();
  if (!session) {
    return (
      <>
        <Link href="/register" className="border border-on-navy px-3 py-1 font-semibold hover:underline">
          Register
        </Link>
        <Link href="/login" className="border border-on-navy px-3 py-1 font-semibold hover:underline">
          Log in
        </Link>
      </>
    );
  }
  return (
    <>
      <span>
        Logged in as <strong>{session.sidh_id}</strong>
      </span>
      <LogoutButton />
    </>
  );
}

export function DemoNotice() {
  return (
    <aside aria-label="Site notice" className="border-b-2 border-warn bg-panel px-4 py-2 text-center text-sm font-semibold">
      {demoIsOn() && "Demonstration project. Sample data. "}Not an official government website.
    </aside>
  );
}

export function SiteFooter() {
  return (
    <footer className="on-navy mt-10 border-t border-line bg-navy text-sm text-on-navy">
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-8 gap-y-3 px-4 py-5">
        <nav aria-label="About and policies">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 underline underline-offset-2">
            <li><Link href="/about">About and team</Link></li>
            <li><Link href="/policies#terms">Terms of use</Link></li>
            <li><Link href="/policies#privacy">Privacy</Link></li>
            <li><Link href="/policies#accessibility">Accessibility</Link></li>
          </ul>
        </nav>
        <p>Last updated: {LAST_UPDATED}</p>
      </div>
    </footer>
  );
}
