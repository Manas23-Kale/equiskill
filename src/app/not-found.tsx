import Link from "next/link";
import { PageHeading } from "@/components/ui";
import { T } from "@/i18n/LocaleContext";

export default function NotFound() {
  return (
    <>
      <PageHeading title={<T k="notFoundTitle" />}><T k="notFoundText" /></PageHeading>
      <Link href="/" className="btn"><T k="notFoundHome" /></Link>
    </>
  );
}
