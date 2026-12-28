import "server-only";
import { getSession, type Session } from "@/lib/auth";
import { assertOk, errorResponse } from "@/lib/database";
import { isDemoId } from "@/lib/demo";
import { cleanChoice, cleanText, isUuid } from "@/lib/input";
import { openUpload } from "@/lib/proofStorage";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** For employer routes, after denyUnlessRole: the session's company, or the response to send. */
export async function sessionCompany(): Promise<{ companyId: string } | { response: Response }> {
  const companyId = (await getSession())?.company_id;
  if (companyId) return { companyId };
  return { response: Response.json({ error: "No company is linked to this login." }, { status: 409 }) };
}

/** Explains the codes raised by supabase/phase8_employer.sql. Other errors return null. */
export function companyProblem(error: { code?: string } | null): Response | null {
  const messages: Record<string, [status: number, message: string]> = {
    ES001: [403, "A reviewer must verify your company before you can publish."],
    ES002: [409, "Your company is already verified, so its details can no longer be changed here. Contact the project team."],
    ES003: [409, "You can add up to 10 documents."],
  };
  const found = messages[error?.code ?? ""];
  return found ? Response.json({ error: found[1] }, { status: found[0] }) : null;
}

const NUMBER_FORMATS: Record<string, { pattern: RegExp; problem: string }> = {
  gstin: { pattern: /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, problem: "Enter a 15-character GSTIN, such as 27ABCDE1234F1Z5." },
  cin: { pattern: /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/, problem: "Enter a 21-character CIN, such as U12345MH2020PTC123456." },
  udyam: { pattern: /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/, problem: "Enter an Udyam number, such as UDYAM-MH-01-1234567." },
  other: { pattern: /^[A-Z0-9][A-Z0-9 /.-]{2,49}$/, problem: "Enter a registration number of 3 to 50 letters and digits." },
};

/** Checks the format only. A reviewer checks the number against the documents. */
export function cleanRegistration(body: Record<string, unknown> | null) {
  const type = cleanChoice(body?.registration_type, Object.keys(NUMBER_FORMATS));
  if (!type) return { problem: "Choose a registration type from the list." };
  const number = cleanText(body?.registration_number, 3, 50)?.toUpperCase();
  if (!number || !NUMBER_FORMATS[type].pattern.test(number)) return { problem: NUMBER_FORMATS[type].problem };
  return { registration: { registration_type: type, registration_number: number } };
}

export interface CompanyDocument {
  id: string;
  document_type: string;
  file_name: string;
  from_demo: boolean;
  created_at: string;
}

interface VerificationRow {
  status: "pending" | "verified" | "rejected";
  registration_type: string | null;
  registration_number: string | null;
  rejection_reason: string | null;
  updated_at: string;
}

/** The employer's own view. Verified companies from before this phase have no review row. */
export async function getCompanyFile(companyId: string) {
  const [company, review, documents] = await Promise.all([
    supabaseAdmin.from("companies").select("name, sector, state, district, verified").eq("id", companyId).maybeSingle(),
    supabaseAdmin
      .from("company_verifications")
      .select("status, registration_type, registration_number, rejection_reason, updated_at")
      .eq("company_id", companyId)
      .maybeSingle()
      .overrideTypes<VerificationRow, { merge: false }>(),
    supabaseAdmin
      .from("company_documents")
      .select("id, document_type, file_name, from_demo, created_at")
      .eq("company_id", companyId)
      .order("created_at")
      .overrideTypes<CompanyDocument[], { merge: false }>(),
  ]);
  assertOk(company.error, "company");
  assertOk(review.error, "company review");
  assertOk(documents.error, "company documents");
  if (!company.data) return null;
  const status = company.data.verified ? ("verified" as const) : review.data?.status === "rejected" ? ("rejected" as const) : ("pending" as const);
  return { company: company.data, review: review.data, documents: documents.data ?? [], status };
}

export interface QueuedCompany extends VerificationRow {
  company_id: string;
  company: {
    name: string;
    sector: string;
    state: string;
    district: string;
    documents: CompanyDocument[];
    contacts: { full_name: string; sidh_id: string; email: string; primary_phone: string | null; phone_verified_at: string | null }[];
  };
  /** Other companies that gave the same registration number. */
  duplicates: number;
}

const QUEUE_LIMIT = 50;

/** For reviewers only: companies waiting for a decision, longest wait first. */
export async function getCompanyQueue(): Promise<QueuedCompany[]> {
  const { data, error } = await supabaseAdmin
    .from("company_verifications")
    .select(
      `company_id, status, registration_type, registration_number, rejection_reason, updated_at,
       company:companies!inner(name, sector, state, district,
         documents:company_documents(id, document_type, file_name, from_demo, created_at),
         contacts:profiles(full_name, sidh_id, email, primary_phone, phone_verified_at))`,
    )
    .eq("status", "pending")
    .order("updated_at")
    .limit(QUEUE_LIMIT)
    .overrideTypes<Omit<QueuedCompany, "duplicates">[], { merge: false }>();
  assertOk(error, "company queue");
  const rows = data ?? [];

  const numbers = rows.flatMap((row) => row.registration_number ?? []);
  const same = numbers.length
    ? await supabaseAdmin.from("company_verifications").select("company_id, registration_number").in("registration_number", numbers)
    : { data: [], error: null };
  assertOk(same.error, "same registration numbers");
  return rows.map((row) => ({
    ...row,
    duplicates: (same.data ?? []).filter(
      (other) => other.registration_number === row.registration_number && other.company_id !== row.company_id,
    ).length,
  }));
}

/**
 * Opens a legal document. Employers can open only their own company's files. Reviewers can open any,
 * but the shared demo reviewer only files uploaded in demo mode.
 */
export async function openCompanyDocument(id: string, session: Session): Promise<Response> {
  if (!isUuid(id)) return openUpload(null);
  try {
    const { data, error } = await supabaseAdmin
      .from("company_documents")
      .select("company_id, storage_path, from_demo")
      .eq("id", id)
      .maybeSingle();
    assertOk(error, "company document");
    const allowed =
      data !== null &&
      (session.role === "employer"
        ? data.company_id === session.company_id
        : session.role === "admin" && (!isDemoId(session.sidh_id) || data.from_demo));
    return await openUpload(allowed ? data.storage_path : null);
  } catch (error) {
    return errorResponse("company-document", error);
  }
}
