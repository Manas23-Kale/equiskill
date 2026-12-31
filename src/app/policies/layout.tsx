import type { ReactNode } from "react";
import { EnglishOnly } from "@/i18n/LocaleContext";

export default function PoliciesLayout({ children }: { children: ReactNode }) {
  return <EnglishOnly>{children}</EnglishOnly>;
}
