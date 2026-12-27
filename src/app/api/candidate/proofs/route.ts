import { randomUUID } from "node:crypto";
import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanChoice, cleanText } from "@/lib/input";
import { PROOF_TYPES } from "@/lib/reference";
import { MAX_PROOF_BYTES, proofBucket, proofFileType } from "@/lib/proofStorage";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PROOFS = 10;
const FORM_OVERHEAD_BYTES = 16 * 1024;

/**
 * Form fields: document_type, file_name, and file. The file is required and stored when
 * PROOF_STORAGE_BUCKET is set; otherwise just its name and type are recorded.
 */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();

  // Refuse a large upload before reading it into memory.
  if (Number(request.headers.get("content-length")) > MAX_PROOF_BYTES + FORM_OVERHEAD_BYTES) {
    return Response.json({ error: "The file must be 4 MB or smaller." }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  const documentType = cleanChoice(form?.get("document_type"), Object.keys(PROOF_TYPES));
  const fileName = cleanText(form?.get("file_name"), 1, 200);
  if (!documentType) return badRequest("Choose a document type from the list.");
  if (!fileName) return badRequest("Choose a file with a name of up to 200 characters.");

  try {
    const outcome = await supabaseAdmin
      .from("candidate_outcomes")
      .select("id")
      .eq("profile_id", session?.profile_id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    assertOk(outcome.error, "outcome");
    if (!outcome.data) return Response.json({ error: "There is no employment record to attach proof to." }, { status: 409 });
    const outcomeId: string = outcome.data.id;

    const existing = await supabaseAdmin.from("proof_documents").select("id").eq("candidate_outcome_id", outcomeId).limit(MAX_PROOFS);
    assertOk(existing.error, "proofs");
    if ((existing.data?.length ?? 0) >= MAX_PROOFS) {
      return Response.json({ error: `You can attach up to ${MAX_PROOFS} documents.` }, { status: 409 });
    }

    const bucket = await proofBucket();
    let storagePath: string | null = null;
    if (bucket) {
      const file = form?.get("file");
      if (!(file instanceof File) || file.size === 0) return badRequest("Choose a file to attach.");
      if (file.size > MAX_PROOF_BYTES) return badRequest("The file must be 4 MB or smaller.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const fileType = proofFileType(bytes);
      if (!fileType) return badRequest("Choose a PDF, PNG or JPG file.");
      // The path never uses the candidate's file name, which could hold personal details or odd characters.
      storagePath = `${outcomeId}/${randomUUID()}.${fileType.extension}`;
      const { error } = await supabaseAdmin.storage.from(bucket).upload(storagePath, bytes, { contentType: fileType.type });
      if (error) {
        console.error("[candidate/proofs] storage:", error.message);
        return Response.json({ error: "The file could not be stored, so nothing was saved. Please try again." }, { status: 502 });
      }
    }

    const { error } = await supabaseAdmin.from("proof_documents").insert({
      candidate_outcome_id: outcomeId,
      document_type: documentType,
      file_name: fileName,
      storage_path: storagePath,
    });
    if (error && bucket && storagePath) await supabaseAdmin.storage.from(bucket).remove([storagePath]);
    assertOk(error, "save proof");
    return Response.json({ success: true, file_stored: storagePath !== null }, { status: 201 });
  } catch (error) {
    return errorResponse("candidate/proofs", error);
  }
}

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}
