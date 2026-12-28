import "server-only";
import { randomUUID } from "node:crypto";
import type { Session } from "@/lib/auth";
import { assertOk, errorResponse, SetupError } from "@/lib/database";
import { isDemoId } from "@/lib/demo";
import { isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Proof and certificate files, in one private Supabase bucket. Set it up with docs/STORAGE_SETUP.md.

const LINK_SECONDS = 60;
const MAX_BYTES = 4 * 1024 * 1024; // Vercel rejects request bodies over 4.5 MB.
const FORM_OVERHEAD_BYTES = 16 * 1024;
export const TOO_LARGE = "The file must be 4 MB or smaller.";

// Checked against the file's first bytes, because the name and declared type can be wrong.
const FILE_TYPES = [
  { extension: "pdf", type: "application/pdf", signature: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { extension: "png", type: "image/png", signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { extension: "jpg", type: "image/jpeg", signature: [0xff, 0xd8, 0xff] },
];

/** The bucket's name, or null when only file names are recorded. */
export const storageBucket = () => process.env.PROOF_STORAGE_BUCKET?.trim() || null;

export type StorageStatus = "off" | "ready" | "missing" | "public";

/** Checks the real bucket, for uploads and for the reviewer's setup panel. */
export async function storageStatus(): Promise<StorageStatus> {
  const bucket = storageBucket();
  if (!bucket) return "off";
  const { data, error } = await supabaseAdmin.storage.getBucket(bucket);
  if (error) {
    console.error("[proof-storage]", error.message);
    return "missing";
  }
  return data.public ? "public" : "ready";
}

/** True for a request that is too big to be a valid upload. Check it before reading the body. */
export const isTooLarge = (request: Request) =>
  Number(request.headers.get("content-length")) > MAX_BYTES + FORM_OVERHEAD_BYTES;

/**
 * Checks and stores a file. Returns its path, which is null when storage is off, or a response
 * to send when the file was refused. Throws SetupError if the bucket is missing or public.
 */
export async function storeUpload(folder: string, file: unknown): Promise<{ path: string | null } | { response: Response }> {
  const refuse = (error: string, status = 400) => ({ response: Response.json({ error }, { status }) });
  const status = await storageStatus();
  const bucket = storageBucket();
  if (!bucket || status === "off") return { path: null };
  if (status !== "ready") {
    console.error(`[proof-storage] bucket ${bucket} is ${status}, so it is not used`);
    throw new SetupError("File storage is not available, so nothing was saved. Please try again later.");
  }

  if (!(file instanceof File) || file.size === 0) return refuse("Choose a file to attach.");
  if (file.size > MAX_BYTES) return refuse(TOO_LARGE);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const fileType = FILE_TYPES.find(({ signature }) => signature.every((byte, index) => bytes[index] === byte));
  if (!fileType) return refuse("Choose a PDF, PNG or JPG file.");

  // The path never uses the person's file name, which could hold personal details or odd characters.
  const path = `${folder}/${randomUUID()}.${fileType.extension}`;
  const { error } = await supabaseAdmin.storage.from(bucket).upload(path, bytes, { contentType: fileType.type });
  if (error) {
    console.error("[proof-storage] upload:", error.message);
    return refuse("The file could not be stored, so nothing was saved. Please try again.", 502);
  }
  return { path };
}

export async function removeUpload(path: string | null): Promise<void> {
  const bucket = storageBucket();
  if (!bucket || !path) return;
  const { error } = await supabaseAdmin.storage.from(bucket).remove([path]);
  if (error) console.error("[proof-storage] remove:", error.message);
}

/** Redirects to a private link that stops working after a minute. Check who is asking first. */
export async function openUpload(path: string | null): Promise<Response> {
  const bucket = storageBucket();
  // The same answer for a missing file and someone else's, so IDs cannot be probed.
  if (!bucket || !path) return Response.json({ error: "No file is available for this document." }, { status: 404 });
  const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(path, LINK_SECONDS);
  if (error) throw new Error(`storage: ${error.message}`);
  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

interface ProofFile {
  storage_path: string | null;
  outcome: { profile_id: string; profile: { sidh_id: string } };
}

/**
 * Opens a proof document. Candidates can open only their own files. Reviewers can open any,
 * but the shared demo reviewer only those of sample people.
 */
export async function openProof(id: string, session: Session): Promise<Response> {
  if (!isUuid(id)) return openUpload(null);
  try {
    const { data, error } = await supabaseAdmin
      .from("proof_documents")
      .select("storage_path, outcome:candidate_outcomes!inner(profile_id, profile:profiles!candidate_outcomes_profile_id_fkey!inner(sidh_id))")
      .eq("id", id)
      .maybeSingle()
      .overrideTypes<ProofFile, { merge: false }>();
    assertOk(error, "proof");
    const allowed =
      data !== null &&
      (session.role === "candidate"
        ? data.outcome.profile_id === session.profile_id
        : session.role === "admin" && (!isDemoId(session.sidh_id) || isDemoId(data.outcome.profile.sidh_id)));
    return await openUpload(allowed ? data.storage_path : null);
  } catch (error) {
    return errorResponse("proof-file", error);
  }
}
