import Image from "next/image";
import { BrandLogo } from "@/components/BrandLogo";
import { T } from "@/i18n/LocaleContext";
import { SHOW_SIDH_LOGIN_PANEL } from "@/lib/brand";
import sidhWelcome from "../../../public/login-sidh-welcome.png";

/** The picture side of the login box. On phones it is there for the first step only, so it never pushes a form down. */
export function LoginPanel({ firstStep }: { firstStep: boolean }) {
  const phone = firstStep ? "" : "max-md:hidden";
  if (SHOW_SIDH_LOGIN_PANEL) {
    return (
      <div className={`relative h-72 bg-[#e6eaf7] md:h-auto ${phone}`}>
        {/* Not optimised, because compressing it would blur the text and shift the background colour. */}
        <Image src={sidhWelcome} alt="Welcome to Skill India Digital Hub (SIDH) — Let's get started" fill unoptimized loading="eager" className="object-contain" />
      </div>
    );
  }
  return (
    <div className={`flex items-center justify-between gap-4 bg-login-panel p-5 md:flex-col md:items-start md:justify-start md:gap-12 md:p-8 lg:p-12 ${phone}`}>
      <div>
        <BrandLogo className="size-14 md:size-20" />
        <p className="mt-3 text-lg font-medium md:mt-6 md:text-2xl"><T k="login.welcome" /></p>
        <p className="mt-1 font-bold text-link uppercase md:text-xl"><T k="login.start" /></p>
      </div>
      <Illustration />
    </div>
  );
}

/** Drawn for EquiSkill: a training record on a tablet, and the 3, 6 and 12 month follow-ups rising beside it. */
function Illustration() {
  return (
    <svg viewBox="0 0 320 240" aria-hidden="true" className="w-36 shrink-0 md:w-full md:max-w-xs md:self-center">
      <ellipse cx="160" cy="226" rx="150" ry="9" fill="#cbd3ea" />
      <rect x="28" y="14" width="150" height="208" rx="12" fill="#0b2a5b" />
      <rect x="38" y="28" width="130" height="180" rx="4" fill="#ffffff" />
      <circle cx="103" cy="66" r="24" fill="#e6eaf7" />
      <circle cx="103" cy="59" r="8.5" fill="#8a97bd" />
      <path d="M87 80a16 13 0 0 1 32 0z" fill="#8a97bd" />
      {[106, 132, 158].map((y) => (
        <g key={y}>
          <circle cx="58" cy={y} r="8" fill="#14803c" />
          <path d={`M54 ${y}l3 3 5-6`} fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="74" y={y - 7} width="80" height="5" rx="2.5" fill="#8a97bd" />
          <rect x="74" y={y + 2} width="54" height="5" rx="2.5" fill="#cbd3ea" />
        </g>
      ))}
      <rect x="52" y="180" width="102" height="16" rx="3" fill="#f58220" />
      <rect x="200" y="164" width="26" height="58" rx="3" fill="#f58220" />
      <rect x="234" y="128" width="26" height="94" rx="3" fill="#14803c" />
      <rect x="268" y="84" width="26" height="138" rx="3" fill="#1f5fbf" />
      <path d="M204 142l36-36 40-40m-15 0h15v15" fill="none" stroke="#0b2a5b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
