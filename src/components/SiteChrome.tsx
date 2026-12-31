import Link from "next/link";
import { Suspense } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { DisplayControls } from "@/components/DisplayControls";
import { HeaderArrowButton } from "@/components/HeaderArrowButton";
import { LogoutButton } from "@/components/LogoutButton";
import { NavLinks } from "@/components/NavLinks";
import { OfficialMark } from "@/components/OfficialMark";
import { getSession, PORTAL_PATHS, type Role } from "@/lib/auth";
import { OFFICIAL_MARKS, SHOW_OFFICIAL_MARKS } from "@/lib/brand";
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
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-4">
        <div className="flex items-center gap-2 sm:gap-3 md:flex-1">
          {SHOW_OFFICIAL_MARKS && <OfficialMarks />}
          <BrandLogo className={SHOW_OFFICIAL_MARKS ? "size-11 sm:size-16" : "size-14 sm:size-16"} />
          <div>
            <Link href="/" className="text-2xl font-bold sm:text-3xl">
              EquiSkill
            </Link>
            <p className="text-sm">Skill and Employment Outcome Intelligence Platform</p>
            {SHOW_OFFICIAL_MARKS && <p className="text-xs">Student entry, not endorsed</p>}
          </div>
        </div>
        <div className="flex min-h-8 flex-wrap items-center gap-3 text-sm">
          <Suspense fallback={null}>
            <SessionStatus />
          </Suspense>
        </div>
      </div>
      <Suspense fallback={<NavLinks />}>
        <SessionNav />
      </Suspense>
    </header>
  );
}

const PORTAL_NAMES: Record<Role, string> = { candidate: "Candidate portal", employer: "Employer portal", admin: "Reviewer portal" };

async function SessionNav() {
  const session = await getSession();
  return <NavLinks portal={session ? [PORTAL_PATHS[session.role], PORTAL_NAMES[session.role]] : undefined} />;
}

/** See src/lib/brand.ts before a public launch. The caption under the tagline keeps the marks from reading as an endorsement. */
function OfficialMarks() {
  return OFFICIAL_MARKS.map((mark) => <OfficialMark key={mark.src} {...mark} />);
}

async function SessionStatus() {
  const session = await getSession();
  if (!session) {
    return (
      <>
        <HeaderArrowButton href="/register">Register</HeaderArrowButton>
        <HeaderArrowButton href="/login" variant="secondary">Log in</HeaderArrowButton>
      </>
    );
  }
  return (
    <>
      <span>
        Logged in as <strong className="font-mono">{session.sidh_id}</strong>
      </span>
      <LogoutButton />
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="on-navy mt-10 border-t border-line bg-navy text-sm text-on-navy">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-5">
        <div className="flex items-center gap-3">
          <BrandLogo className="size-12" />
          <p>
            <span className="block font-bold">EquiSkill</span>
            Student project. Not an official government website.
          </p>
        </div>
        <nav aria-label="About and policies">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 underline underline-offset-2">
            <li><Link href="/about">About and Team</Link></li>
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
