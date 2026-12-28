import "server-only";
import type { Session } from "@/lib/auth";
import { assertOk, errorResponse, isMissingSchema, SetupError } from "@/lib/database";
import { isDemoId } from "@/lib/demo";
import { cleanChoice, cleanText, isUuid, redactContacts } from "@/lib/input";
import { EMPLOYMENT_LABELS, FEEDBACK_LABELS, GRADUATE_LABELS, MAX_MONTHLY_PAY, MAX_MONTHS_IN_WORK } from "@/lib/reference";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const SETUP = "Outcome updates are not set up yet. Run supabase/phase10_outcome_updates.sql in Supabase first, after the earlier phase files.";

const PROBLEMS: Record<string, [status: number, error: string]> = {
  same: [409, "Nothing was changed, so nothing was saved."],
  changed: [409, "Someone else changed this record after you opened it. Close this form, refresh the page and try again."],
  not_found: [404, "This record was not found."],
  not_allowed: [403, "Your company must be verified before it can update hires."],
};

export function assertSetUp(error: { code?: string; message: string } | null, label: string): void {
  if (isMissingSchema(error)) throw new SetupError(SETUP);
  assertOk(error, label);
}

const isWholeNumber = (value: unknown, max: number) => Number.isInteger(value) && Number(value) >= 0 && Number(value) <= max;
const todayInIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const isPastDate = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= "2000-01-01" && value <= todayInIndia() &&
  new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

/** Each field is optional. A field that is sent must be valid. */
const FIELDS: Record<string, [isValid: (value: unknown) => boolean, error: string]> = {
  graduate_status: [(value) => cleanChoice(value, Object.keys(GRADUATE_LABELS)) !== null, "Choose a training status."],
  employment_status: [(value) => cleanChoice(value, Object.keys(EMPLOYMENT_LABELS)) !== null, "Choose an employment status."],
  company_id: [(value) => value === null || isUuid(value), "Choose a company from the list."],
  monthly_salary: [(value) => value === null || isWholeNumber(value, MAX_MONTHLY_PAY), "Enter monthly pay as a whole number of rupees."],
  retention_months: [(value) => isWholeNumber(value, MAX_MONTHS_IN_WORK), `Enter months in work as a whole number from 0 to ${MAX_MONTHS_IN_WORK}.`],
  feedback_status: [(value) => cleanChoice(value, Object.keys(FEEDBACK_LABELS)) !== null, "Choose a follow-up status."],
  last_feedback_date: [(value) => value === null || isPastDate(value), "Enter a follow-up date that is not in the future."],
};
const EMPLOYER_FIELDS = ["employment_status", "monthly_salary", "retention_months"];

/** Saves { seen, note, ...fields } on an outcome. The database function checks who may change what. */
export async function saveOutcome(id: unknown, body: Record<string, unknown> | null, session: Session): Promise<Response> {
  const refuse = (error: string, status = 400) => Response.json({ error }, { status });
  if (!isUuid(id) || typeof body?.seen !== "string" || Number.isNaN(Date.parse(body.seen))) return refuse("Choose a record to update.");
  const isReviewer = session.role === "admin";

  const set: Record<string, unknown> = {};
  for (const [name, [isValid, error]] of Object.entries(FIELDS)) {
    if (!(name in body) || (!isReviewer && !EMPLOYER_FIELDS.includes(name))) continue;
    if (!isValid(body[name])) return refuse(error);
    set[name] = body[name];
  }
  // An employer knows only whether someone still works there.
  if (!isReviewer && !["employed", "apprentice", "unemployed"].includes(String(set.employment_status))) return refuse("Choose an employment status.");
  const note = cleanText(body.note ?? "", isReviewer ? 5 : 0, 300);
  if (note === null) return refuse(isReviewer ? "Say where this information came from, in 5 to 300 characters." : "Keep the note to 300 characters.");

  try {
    const { data: target, error } = await supabaseAdmin
      .from("candidate_outcomes")
      .select("company_id, profile:profiles!candidate_outcomes_profile_id_fkey!inner(sidh_id)")
      .eq("id", id)
      .maybeSingle()
      .overrideTypes<{ company_id: string | null; profile: { sidh_id: string } }, { merge: false }>();
    assertOk(error, "outcome");
    // Anyone can use the shared demo logins, so they never change a real person's record.
    if (target && isDemoId(session.sidh_id) && !isDemoId(target.profile.sidh_id)) {
      return isReviewer ? refuse("The shared demo reviewer can update sample records only.", 403) : refuse(PROBLEMS.not_found[1], 404);
    }
    if (isReviewer && typeof set.company_id === "string" && set.company_id !== target?.company_id) {
      const company = await supabaseAdmin.from("companies").select("id").eq("id", set.company_id).eq("verified", true).maybeSingle();
      assertOk(company.error, "company");
      if (!company.data) return refuse("Choose a verified company from the list.");
    }

    const saved = await supabaseAdmin.rpc("update_outcome", {
      p: { outcome: id, actor: session.profile_id, company: isReviewer ? null : session.company_id, seen: body.seen, set, note: redactContacts(note) },
    });
    assertSetUp(saved.error, "update outcome");
    if (saved.data === "saved") return Response.json({ success: true });
    const [status, message] = PROBLEMS[saved.data];
    return refuse(message, status);
  } catch (error) {
    return errorResponse("outcome-update", error);
  }
}

const MAX_HISTORY = 20;

/** One outcome with its history, for the reviewer's form. Contact details are left out. */
export async function getOutcomeForReview(id: string) {
  const [outcome, history, companies] = await Promise.all([
    supabaseAdmin
      .from("candidate_outcomes")
      .select("company_id, graduate_status, employment_status, monthly_salary, retention_months, feedback_status, last_feedback_date, updated_at")
      .eq("id", id)
      .maybeSingle(),
    supabaseAdmin
      .from("outcome_updates")
      .select("id, changed_by_role, changes, note, created_at, by:profiles!outcome_updates_changed_by_fkey(sidh_id)")
      .eq("candidate_outcome_id", id)
      .order("created_at", { ascending: false })
      .limit(MAX_HISTORY)
      .overrideTypes<OutcomeUpdate[], { merge: false }>(),
    supabaseAdmin.from("companies").select("id, name, state, verified").order("name"),
  ]);
  assertOk(outcome.error, "outcome");
  assertSetUp(history.error, "outcome history");
  assertOk(companies.error, "companies");
  if (!outcome.data) return null;

  // Past companies are named in the history, even ones that cannot be chosen now.
  const names = Object.fromEntries((companies.data ?? []).map((company) => [company.id, company.name]));
  return {
    outcome: outcome.data,
    companies: (companies.data ?? []).filter((company) => company.verified || company.id === outcome.data?.company_id)
      .map(({ id: companyId, name, state }) => ({ id: companyId, name, state })),
    history: (history.data ?? []).map(({ changes, ...row }) => ({
      ...row,
      changes: changes.company_id
        ? { ...changes, company_id: { from: nameOf(changes.company_id.from), to: nameOf(changes.company_id.to) } }
        : changes,
    })),
  };

  function nameOf(companyId: string | number | null) {
    return companyId === null ? null : (names[companyId] ?? "A removed company");
  }
}

export interface OutcomeUpdate {
  id: string;
  changed_by_role: "admin" | "employer";
  changes: Record<string, { from: string | number | null; to: string | number | null }>;
  note: string | null;
  created_at: string;
  by: { sidh_id: string } | null;
}
export type OutcomeReview = NonNullable<Awaited<ReturnType<typeof getOutcomeForReview>>>;

/** People this company selected but has not recorded as hires. Empty until the Phase 10 migration is run. */
export async function getHiresToRecord(companyId: string): Promise<{ id: string; full_name: string; job_title: string; updated_at: string }[]> {
  const { data, error } = await supabaseAdmin.rpc("hires_to_record", { p_company: companyId });
  if (isMissingSchema(error)) return [];
  assertOk(error, "hires to record");
  return data ?? [];
}
