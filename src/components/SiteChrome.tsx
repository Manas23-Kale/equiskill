import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { DisplayControls } from "@/components/DisplayControls";
import { HideOnHome } from "@/components/HideOnHome";
import { LogoutButton } from "@/components/LogoutButton";
import { NavLinks } from "@/components/NavLinks";
import { getSession, PORTAL_PATHS, type Role } from "@/lib/auth";
import { OFFICIAL_MARKS, SHOW_OFFICIAL_MARKS } from "@/lib/brand";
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
        <div className="flex items-center gap-3">
          <BrandLogo className="size-14 sm:size-16" />
          <div>
            <Link href="/" className="text-2xl font-bold sm:text-3xl">
              EquiSkill
            </Link>
            <p className="text-sm">Skill and Employment Outcome Intelligence Platform</p>
          </div>
        </div>
        {SHOW_OFFICIAL_MARKS && <OfficialMarks />}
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

/** See src/lib/brand.ts before a public launch. The caption keeps the marks from reading as an endorsement. */
function OfficialMarks() {
  return (
    <div className="flex items-center gap-3">
      {OFFICIAL_MARKS.map(({ src, alt, width, height }) => (
        <Image key={src} src={src} alt={alt} width={width} height={height} loading="eager" className="h-12 w-auto bg-white p-0.5 sm:h-14" />
      ))}
      <p className="text-xs leading-snug">
        Student entry,
        <span className="block">not endorsed</span>
      </p>
    </div>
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

/** Every page but the home page. The footer says the site is not official on all of them. */
export function DemoNotice() {
  return (
    <HideOnHome>
      <aside aria-label="Site notice" className="border-b-2 border-warn bg-panel px-4 py-2 text-center text-sm font-semibold">
        {demoIsOn() && "Demonstration project. Sample data. "}Not an official government website.
      </aside>
    </HideOnHome>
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
