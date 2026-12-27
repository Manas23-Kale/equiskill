import "server-only";
import type { Session } from "@/lib/auth";
import { assertOk, errorResponse, SetupError } from "@/lib/database";
import { isDemoId } from "@/lib/demo";
import { isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const LINK_SECONDS = 60;
export const MAX_PROOF_BYTES = 4 * 1024 * 1024; // Vercel rejects request bodies over 4.5 MB.

// Checked against the file's first bytes, because the name and declared type can be wrong.
const FILE_TYPES = [
  { extension: "pdf", type: "application/pdf", signature: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { extension: "png", type: "image/png", signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { extension: "jpg", type: "image/jpeg", signature: [0xff, 0xd8, 0xff] },
];

export const proofFileType = (bytes: Uint8Array) =>
  FILE_TYPES.find(({ signature }) => signature.every((byte, index) => bytes[index] === byte));

/** The bucket's name, or null when only file names are recorded. Throws if the bucket is missing or public. */
export async function proofBucket(): Promise<string | null> {
  const bucket = process.env.PROOF_STORAGE_BUCKET?.trim();
  if (!bucket) return null;
  const { data, error } = await supabaseAdmin.storage.getBucket(bucket);
  if (error || data.public) {
    console.error("[proof-storage]", error ? error.message : `bucket ${bucket} is public, so it is not used`);
    throw new SetupError("File storage is not available, so nothing was saved. Please try again later.");
  }
  return bucket;
}

interface ProofFile {
  storage_path: string | null;
  outcome: { profile_id: string; profile: { sidh_id: string } };
}

/**
 * Redirects to a private link that stops working after a minute. Candidates can open only their
 * own files. Reviewers can open any, but the shared demo reviewer only those of sample people.
 */
export async function openProof(id: string, session: Session): Promise<Response> {
  const bucket = process.env.PROOF_STORAGE_BUCKET?.trim();
  try {
    let path: string | null = null;
    if (bucket && isUuid(id)) {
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
      if (allowed) path = data.storage_path;
    }
    // The same answer for a missing file and someone else's, so IDs cannot be probed.
    if (!bucket || !path) return Response.json({ error: "No file is available for this document." }, { status: 404 });

    const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(path, LINK_SECONDS);
    if (error) throw new Error(`storage: ${error.message}`);
    return new Response(null, {
      status: 302,
      headers: { Location: data.signedUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch (error) {
    return errorResponse("proof-file", error);
  }
}
