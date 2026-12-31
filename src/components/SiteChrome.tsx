import Link from "next/link";
import { Suspense } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { DisplayControls } from "@/components/DisplayControls";
import { HeaderArrowButton } from "@/components/HeaderArrowButton";
import { LocalLandmark } from "@/components/LocalLandmark";
import { LogoutButton } from "@/components/LogoutButton";
import { NavLinks } from "@/components/NavLinks";
import { OfficialMark } from "@/components/OfficialMark";
import { SetuChatbot } from "@/components/SetuChatbot";
import { T } from "@/i18n/LocaleContext";
import { getSession, PORTAL_PATHS } from "@/lib/auth";
import { OFFICIAL_MARKS, SHOW_OFFICIAL_MARKS } from "@/lib/brand";
import { LAST_UPDATED } from "@/lib/reference";

export function SiteHeader() {
  return (
    <header className="on-navy bg-navy text-on-navy">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-safe py-1.5 text-xs">
        {/* On phones it appears once a keyboard reaches it, which leaves one row for the controls. */}
        <a href="#main" className="py-1 underline underline-offset-2 pointer-coarse:py-3 max-sm:not-focus:sr-only">
          <T k="skip" />
        </a>
        <DisplayControls />
      </div>
      <div aria-hidden="true">
        <div className="h-1 bg-[#ff9933]" />
        <div className="h-1 bg-white" />
        <div className="h-1 bg-[#138808]" />
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-safe py-3 sm:py-4">
        {/* With the marks on, a phone has no room for the tagline beside them, so it moves below. */}
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 sm:gap-x-3 md:flex-1">
          <div className={`flex items-center gap-2 sm:gap-3 ${SHOW_OFFICIAL_MARKS ? "row-span-2 sm:row-span-3" : "row-span-2"}`}>
            {SHOW_OFFICIAL_MARKS && <OfficialMarks />}
            <BrandLogo className={SHOW_OFFICIAL_MARKS ? "size-11 sm:size-16" : "size-14 sm:size-16"} />
          </div>
          {/* The padding makes it easier to tap, and the margin takes the same space back. */}
          <Link href="/" className="-my-2 justify-self-start py-2 text-2xl font-bold sm:text-3xl">
            EquiSkill
          </Link>
          <p className={`text-sm ${SHOW_OFFICIAL_MARKS ? "max-sm:order-last max-sm:col-span-2 max-sm:mt-2 max-sm:text-xs max-sm:text-balance" : ""}`}>
            <T k="tagline" />
          </p>
          {SHOW_OFFICIAL_MARKS && <p className="text-xs text-balance"><T k="notEndorsed" /></p>}
        </div>
        <div className="flex min-h-9.5 flex-wrap items-center gap-3 text-sm pointer-coarse:min-h-11 max-sm:w-full">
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

const PORTAL_NAMES = { candidate: "nav.candidate", employer: "nav.employer", admin: "nav.admin" } as const;

async function SessionNav() {
  const session = await getSession();
  return <NavLinks portal={session ? [PORTAL_PATHS[session.role], PORTAL_NAMES[session.role]] : undefined} />;
}

/** See src/lib/brand.ts before a public launch. The caption beside them keeps the marks from reading as an endorsement. */
function OfficialMarks() {
  return OFFICIAL_MARKS.map((mark) => <OfficialMark key={mark.src} {...mark} />);
}

async function SessionStatus() {
  const session = await getSession();
  if (!session) {
    return (
      <>
        <HeaderArrowButton href="/register" className="justify-center max-sm:flex-1"><T k="register" /></HeaderArrowButton>
        <HeaderArrowButton href="/login" variant="secondary" className="justify-center max-sm:flex-1"><T k="logIn" /></HeaderArrowButton>
      </>
    );
  }
  return (
    <>
      <span>
        <T k="loggedInAs" values={{ id: <strong className="font-mono">{session.sidh_id}</strong> }} />
      </span>
      <LogoutButton />
    </>
  );
}

export function SiteFooter() {
  return (
    <>
      {/* The space at the bottom keeps the Ask Setu button off the last line. */}
      <footer className="on-navy mt-10 border-t border-line bg-navy text-sm text-on-navy">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-safe pt-5 pb-[calc(4.75rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3">
            <BrandLogo className="size-12" />
            <p>
              <span className="block font-bold">EquiSkill</span>
              <T k="footer.disclaimer" />
            </p>
          </div>
          <LocalLandmark as="nav" labelKey="footer.nav">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 pointer-coarse:gap-y-0 [&_a]:underline [&_a]:underline-offset-2 pointer-coarse:[&_a]:inline-block pointer-coarse:[&_a]:py-2.5">
              <li><Link href="/about"><T k="nav.about" /></Link></li>
              <li><Link href="/policies#terms"><T k="footer.terms" /></Link></li>
              <li><Link href="/policies#privacy"><T k="footer.privacy" /></Link></li>
              <li><Link href="/policies#accessibility"><T k="footer.accessibility" /></Link></li>
            </ul>
          </LocalLandmark>
          <p><T k="footer.updated" values={{ date: LAST_UPDATED }} /></p>
        </div>
      </footer>
      <SetuChatbot />
    </>
  );
}
