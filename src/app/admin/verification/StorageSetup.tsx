import { Notice } from "@/components/ui";
import { storageStatus, type StorageStatus } from "@/lib/proofStorage";

const MESSAGES: Record<Exclude<StorageStatus, "ready">, string> = {
  off: "File storage is not set up, so only document names are saved.",
  missing: "The storage bucket could not be found, so uploads are refused.",
  public: "The storage bucket is public, so uploads are refused to protect candidates.",
};

/** Tells reviewers whether files can be stored, and how to fix it. */
export async function StorageSetup() {
  const status = await storageStatus();
  if (status === "ready") return <Notice tone="good" title="File storage is ready. Documents are kept in a private bucket." />;
  return (
    <Notice tone="warn" title={MESSAGES[status]}>
      <p className="mt-1">To fix this, the site owner needs to:</p>
      <ol className="list-decimal pl-5">
        <li>Run supabase/phase6_proof_bucket.sql in the Supabase SQL Editor. It creates a private bucket, or makes an existing one private.</li>
        <li>Set PROOF_STORAGE_BUCKET to proof-documents in Vercel, then redeploy.</li>
        <li>Open this page again to check.</li>
      </ol>
      <p className="mt-1">The full steps are in docs/STORAGE_SETUP.md.</p>
    </Notice>
  );
}
