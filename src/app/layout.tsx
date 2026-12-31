import type { Metadata, Viewport } from "next";
import { Geist_Mono, Instrument_Sans } from "next/font/google";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { DISPLAY_SCRIPT } from "@/components/displayScript";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { demoIsOn } from "@/lib/demo";
import "./globals.css";

const instrumentSans = Instrument_Sans({ variable: "--font-instrument-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "EquiSkill", template: "%s | EquiSkill" },
  description: `Skill and employment outcome tracking.${demoIsOn() ? " Demonstration project with sample data." : ""}`,
};

// Lets the navy bands reach the screen edges on phones with a notch. The px-safe class keeps the content clear of it.
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The display script sets data attributes on <html> before React hydrates.
    <html lang="en" className={`${instrumentSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: DISPLAY_SCRIPT }} />
      </head>
      <body className="flex min-h-svh flex-col">
        <SiteHeader />
        <AnnouncementBar />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-safe py-5 outline-none">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
