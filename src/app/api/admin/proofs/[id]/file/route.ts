import type { NextRequest } from "next/server";
import { denyUnlessRole } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { isUuid } from "@/lib/input";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Redirects a reviewer to a private link for one document. The link stops working after a minute. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;
  const { id } = await params;
  const bucket = process.env.PROOF_STORAGE_BUCKET;

  try {
    const proof = isUuid(id) ? await supabaseAdmin.from("proof_documents").select("storage_path").eq("id", id).maybeSingle() : null;
    assertOk(proof?.error ?? null, "proof");
    if (!bucket || !proof?.data?.storage_path) {
      return Response.json({ error: "No file is stored for this document." }, { status: 404 });
    }
    const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(proof.data.storage_path, 60);
    if (error) throw new Error(`storage: ${error.message}`);
    return Response.redirect(data.signedUrl);
  } catch (error) {
    return errorResponse("admin/proofs", error);
  }
}
