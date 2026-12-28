import { denyUnlessRole } from "@/lib/auth";
import { companyProblem, sessionCompany } from "@/lib/company";
import { assertOk, errorResponse, SetupError } from "@/lib/database";
import { demoIsOn } from "@/lib/demo";
import { cleanChoice, cleanText } from "@/lib/input";
import { isTooLarge, removeUpload, storageBucket, storeUpload, TOO_LARGE } from "@/lib/proofStorage";
import { takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { COMPANY_DOCUMENTS } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_PER_HOUR = 40;

/** Adds a legal document for the session's company. Form fields: document_type, file_name, file. */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("employer");
  if (denied) return denied;
  const session = await sessionCompany();
  if ("response" in session) return session.response;
  if (isTooLarge(request)) return Response.json({ error: TOO_LARGE }, { status: 413 });

  const form = await request.formData().catch(() => null);
  const type = cleanChoice(form?.get("document_type"), Object.keys(COMPANY_DOCUMENTS));
  const fileName = cleanText(form?.get("file_name"), 1, 200);
  if (!type) return Response.json({ error: "Choose a document type." }, { status: 400 });
  if (!fileName) return Response.json({ error: "Choose a file to attach." }, { status: 400 });

  try {
    // A reviewer has to read the file, so a name alone is no use here.
    if (!storageBucket()) throw new SetupError("File storage is not set up yet, so documents cannot be uploaded. Contact the project team.");
    const wait = await takeLimits([{ key: `company-file:${session.companyId}`, max: MAX_PER_HOUR, seconds: 60 * 60 }]);
    if (wait) return tooManyRequests(wait);

    const upload = await storeUpload(`companies/${session.companyId}`, form?.get("file"));
    if ("response" in upload) return upload.response;
    const { error } = await supabaseAdmin.rpc("add_company_document", {
      p_company_id: session.companyId,
      p_type: type,
      p_file_name: fileName,
      p_path: upload.path,
      p_from_demo: demoIsOn(),
    });
    if (error) await removeUpload(upload.path);
    const problem = companyProblem(error);
    if (problem) return problem;
    assertOk(error, "add company document");
    return Response.json({ success: true }, { status: 201 });
  } catch (error) {
    return errorResponse("employer/documents", error);
  }
}
