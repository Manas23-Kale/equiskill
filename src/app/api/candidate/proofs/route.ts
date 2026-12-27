import { randomUUID } from "node:crypto";
import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanChoice, cleanText } from "@/lib/input";
import { PROOF_TYPES } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PROOFS = 10;
const MAX_BYTES = 4 * 1024 * 1024; // Vercel rejects request bodies over 4.5 MB.

// Checked against the file's first bytes, because the name and declared type can be wrong.
const FILE_TYPES = [
  { extension: "pdf", type: "application/pdf", signature: [0x25, 0x50, 0x44, 0x46] },
  { extension: "png", type: "image/png", signature: [0x89, 0x50, 0x4e, 0x47] },
  { extension: "jpg", type: "image/jpeg", signature: [0xff, 0xd8, 0xff] },
];

/**
 * Form fields: document_type, file_name, and file (optional). The file is stored only
 * when PROOF_STORAGE_BUCKET is set; otherwise just its name and type are recorded.
 */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();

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

    const bucket = process.env.PROOF_STORAGE_BUCKET;
    const file = form?.get("file");
    let storagePath: string | null = null;
    if (bucket && file instanceof File) {
      if (file.size > MAX_BYTES) return badRequest("The file must be 4 MB or smaller.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const fileType = FILE_TYPES.find(({ signature }) => signature.every((byte, index) => bytes[index] === byte));
      if (!fileType) return badRequest("Choose a PDF, PNG or JPG file.");
      storagePath = `${outcomeId}/${randomUUID()}.${fileType.extension}`;
      const { error } = await supabaseAdmin.storage.from(bucket).upload(storagePath, bytes, { contentType: fileType.type });
      if (error) throw new Error(`storage: ${error.message}`);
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
