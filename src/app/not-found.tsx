import Link from "next/link";
import { PageHeading } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <PageHeading title="Page not found">The address may be wrong, or the page may have moved.</PageHeading>
      <Link href="/" className="btn">Go to the home page</Link>
    </>
  );
}
