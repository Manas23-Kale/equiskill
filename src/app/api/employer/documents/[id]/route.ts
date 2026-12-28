import { denyUnlessRole } from "@/lib/auth";
import { companyProblem, sessionCompany } from "@/lib/company";
import { assertOk, errorResponse } from "@/lib/database";
import { isUuid } from "@/lib/input";
import { removeUpload } from "@/lib/proofStorage";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Deletes one of the company's own documents and its file. Closed once the company is verified. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await sessionCompany();
  if ("response" in session) return session.response;
  const { id } = await params;

  try {
    const { data, error } = isUuid(id)
      ? await supabaseAdmin.rpc("remove_company_document", { p_company_id: session.companyId, p_id: id })
      : { data: null, error: null };
    const problem = companyProblem(error);
    if (problem) return problem;
    assertOk(error, "remove company document");
    if (!data) return Response.json({ error: "This document was not found." }, { status: 404 });
    await removeUpload(data);
    return Response.json({ success: true });
  } catch (error) {
    return errorResponse("employer/documents", error);
  }
}
