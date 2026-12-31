import type { ReactNode } from "react";
import { EnglishOnly } from "@/i18n/LocaleContext";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <EnglishOnly notice="portal.english">{children}</EnglishOnly>;
}
