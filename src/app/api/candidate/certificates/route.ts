import { denyUnlessRole, getSession } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { cleanText } from "@/lib/input";
import { isTooLarge, removeUpload, storeUpload, TOO_LARGE } from "@/lib/proofStorage";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const MAX_CERTIFICATES = 20;

/** Form fields: title, issuer, issued_on (optional), file_name and file (optional). */
export async function POST(request: Request) {
  const denied = await denyUnlessRole("candidate");
  if (denied) return denied;
  const session = await getSession();
  if (!session) return Response.json({ error: "Please log in to continue." }, { status: 401 });
  if (isTooLarge(request)) return Response.json({ error: TOO_LARGE }, { status: 413 });

  const form = await request.formData().catch(() => null);
  const title = cleanText(form?.get("title"), 2, 120);
  const issuer = cleanText(form?.get("issuer"), 2, 120);
  const issuedOn = form?.get("issued_on") || null;
  const file = form?.get("file");
  const hasFile = file instanceof File && file.size > 0;
  const fileName = cleanText(form?.get("file_name"), 1, 200);
  if (!title) return badRequest("Enter the certificate's name.");
  if (!issuer) return badRequest("Enter who issued the certificate.");
  if (issuedOn !== null && !isPastDate(issuedOn)) return badRequest("Enter a date of issue that is not in the future.");

  try {
    const existing = await supabaseAdmin
      .from("candidate_certificates")
      .select("id")
      .eq("profile_id", session.profile_id)
      .limit(MAX_CERTIFICATES);
    assertOk(existing.error, "certificates");
    if ((existing.data?.length ?? 0) >= MAX_CERTIFICATES) {
      return Response.json({ error: `You can add up to ${MAX_CERTIFICATES} certificates.` }, { status: 409 });
    }

    const upload = hasFile ? await storeUpload(`certificates/${session.profile_id}`, file) : { path: null };
    if ("response" in upload) return upload.response;

    const { error } = await supabaseAdmin.from("candidate_certificates").insert({
      profile_id: session.profile_id,
      title,
      issuer,
      issued_on: issuedOn,
      file_name: fileName,
      storage_path: upload.path,
    });
    if (error) await removeUpload(upload.path);
    assertOk(error, "save certificate");
    return Response.json({ success: true, file_stored: upload.path !== null }, { status: 201 });
  } catch (error) {
    return errorResponse("candidate/certificates", error);
  }
}

function isPastDate(value: FormDataEntryValue): boolean {
  if (typeof value !== "string" || !/^(19|20)\d\d-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // An impossible date such as 31 February rolls over, so compare it with what was typed.
  // India is ahead of UTC, so "today" there can be tomorrow here.
  return date.getTime() <= Date.now() + 6 * 60 * 60 * 1000 && date.toISOString().startsWith(value);
}

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}
