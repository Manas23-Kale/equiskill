/**
 * Sets up the private Supabase Storage bucket for proof documents and certificates.
 *
 *   npm run setup:storage        (Node 22.18+; reads .env.local)
 *
 * Creates the bucket, or makes an existing one private, then stores, signs, opens and deletes
 * a tiny test file. Safe to re-run: it never touches other files.
 * It needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const envFile = fileURLToPath(new URL("../.env.local", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucket = process.env.PROOF_STORAGE_BUCKET?.trim() || "proof-documents";

// Keep these the same as supabase/phase6_proof_bucket.sql.
const SETTINGS = {
  public: false,
  fileSizeLimit: 4 * 1024 * 1024,
  allowedMimeTypes: ["application/pdf", "image/png", "image/jpeg"],
};

function stopOn(error: { message: string } | null, step: string): void {
  if (error) throw new Error(`${step}: ${error.message}`);
}

async function main() {
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  const { storage } = createClient(url, key, { auth: { persistSession: false } });

  const { data: buckets, error } = await storage.listBuckets();
  stopOn(error, "Could not list buckets");
  const existing = buckets?.find(({ id }) => id === bucket);
  const saved = existing ? await storage.updateBucket(bucket, SETTINGS) : await storage.createBucket(bucket, SETTINGS);
  stopOn(saved.error, "Could not save the bucket");
  console.log(`${existing ? "Updated" : "Created"} the private bucket "${bucket}".`);

  const files = storage.from(bucket);
  const path = `setup-check/${crypto.randomUUID()}.pdf`;
  const uploaded = await files.upload(path, new TextEncoder().encode("%PDF-1.4 setup check"), { contentType: "application/pdf" });
  stopOn(uploaded.error, "Could not upload a test file");
  try {
    const signed = await files.createSignedUrl(path, 60);
    if (signed.error) throw new Error(`Could not sign a link: ${signed.error.message}`);
    const opened = await fetch(signed.data.signedUrl);
    if (!opened.ok) throw new Error(`The signed link answered ${opened.status}`);
    const open = await fetch(files.getPublicUrl(path).data.publicUrl);
    if (open.ok) throw new Error("The test file can be opened without a signed link, so the bucket is not private");
  } finally {
    const removed = await files.remove([path]);
    if (removed.error) console.error(`Delete ${path} by hand: ${removed.error.message}`);
  }
  console.log("Upload, private link and delete all work.");

  if (process.env.PROOF_STORAGE_BUCKET?.trim() !== bucket) {
    console.log(`\nLast step: set PROOF_STORAGE_BUCKET=${bucket} in .env.local and in Vercel, then restart or redeploy.`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
