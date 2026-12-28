import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanChoice, cleanText } from "@/lib/input";
import { PROOF_TYPES } from "@/lib/reference";
import { isTooLarge, removeUpload, storeUpload, TOO_LARGE } from "@/lib/proofStorage";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PROOFS = 10;

/**
 * Form fields: document_type, file_name, and file. The file is required and stored when
 * PROOF_STORAGE_BUCKET is set; otherwise just its name and type are recorded.
 */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();

  // Refuse a large upload before reading it into memory.
  if (isTooLarge(request)) return Response.json({ error: TOO_LARGE }, { status: 413 });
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

    const upload = await storeUpload(outcomeId, form?.get("file"));
    if ("response" in upload) return upload.response;

    const { error } = await supabaseAdmin.from("proof_documents").insert({
      candidate_outcome_id: outcomeId,
      document_type: documentType,
      file_name: fileName,
      storage_path: upload.path,
    });
    if (error) await removeUpload(upload.path);
    assertOk(error, "save proof");
    return Response.json({ success: true, file_stored: upload.path !== null }, { status: 201 });
  } catch (error) {
    return errorResponse("candidate/proofs", error);
  }
}

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}
