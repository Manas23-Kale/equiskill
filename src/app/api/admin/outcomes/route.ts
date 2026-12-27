import type { NextRequest } from "next/server";
import { denyUnlessRole } from "@/lib/auth";
import { maskEmail, maskPhone } from "@/lib/format";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStages } from "@/lib/verification";

const EMPLOYMENT_STATUSES = ["employed", "self_employed", "apprentice", "unemployed", "not_in_labour_force"] as const;
const FEEDBACK_STATUSES = ["pending", "completed", "no_response"] as const;
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

// Foreign keys are named explicitly because profiles also links to companies.
const PROFILE_FK = "profiles!candidate_outcomes_profile_id_fkey!inner";
const COMPANY_FK = "companies!candidate_outcomes_company_id_fkey";
const ROW_COLUMNS = `
  id, state, district, sector, training_provider, employment_status, graduate_status,
  monthly_salary, retention_months, last_feedback_date, feedback_status, updated_at,
  profile:${PROFILE_FK}(id, sidh_id, full_name, email, primary_phone, secondary_phone),
  company:${COMPANY_FK}(id, name, sector, verified)
`;

interface OutcomeRow {
  id: string;
  profile: { email: string; primary_phone: string | null; secondary_phone: string | null; [key: string]: unknown };
  [key: string]: unknown;
}

export async function GET(request: NextRequest) {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;

  const params = request.nextUrl.searchParams;
  const state = params.get("state")?.trim().toUpperCase();
  const sector = params.get("sector")?.trim();
  const employmentStatus = params.get("employment_status");
  const feedbackStatus = params.get("feedback_status");
  // Keep only characters found in names, SIDH IDs and emails; the rest have meaning in filter syntax.
  const search = params.get("search")?.replace(/[^\p{L}\p{M}\p{N}\s@._+-]/gu, " ").trim().slice(0, 100);
  const page = Number(params.get("page") ?? 1);
  const pageSize = Number(params.get("page_size") ?? DEFAULT_PAGE_SIZE);

  if (employmentStatus && !EMPLOYMENT_STATUSES.some((s) => s === employmentStatus)) {
    return badRequest(`employment_status must be one of: ${EMPLOYMENT_STATUSES.join(", ")}`);
  }
  if (feedbackStatus && !FEEDBACK_STATUSES.some((s) => s === feedbackStatus)) {
    return badRequest(`feedback_status must be one of: ${FEEDBACK_STATUSES.join(", ")}`);
  }
  if (!Number.isInteger(page) || page < 1 || page > 100_000) return badRequest("page must be a positive whole number");
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
    return badRequest(`page_size must be between 1 and ${MAX_PAGE_SIZE}`);
  }

  // The rows and every KPI share these filters, so the cards always match the table.
  function filtered(columns: string, countOnly: boolean) {
    let query = supabaseAdmin
      .from("candidate_outcomes")
      .select(columns, countOnly ? { count: "exact", head: true } : undefined);
    if (state) query = query.eq("state", state);
    if (sector) query = query.eq("sector", sector);
    if (employmentStatus) query = query.eq("employment_status", employmentStatus);
    if (feedbackStatus) query = query.eq("feedback_status", feedbackStatus);
    if (search) {
      const pattern = `"%${search}%"`;
      query = query.or(`full_name.ilike.${pattern},sidh_id.ilike.${pattern},email.ilike.${pattern}`, {
        referencedTable: "profile",
      });
    }
    return query;
  }

  async function count(column?: "employment_status" | "feedback_status", value?: string): Promise<number> {
    const query = filtered(`id, profile:${PROFILE_FK}(id)`, true);
    const { count, error } = await (column && value ? query.eq(column, value) : query);
    if (error || count === null) throw new Error(`count failed: ${error?.message ?? "no count returned"}`);
    return count;
  }

  try {
    const from = (page - 1) * pageSize;
    const [result, total, employment, feedback] = await Promise.all([
      filtered(ROW_COLUMNS, false)
        .order("updated_at", { ascending: false })
        .order("id")
        .range(from, from + pageSize - 1)
        .overrideTypes<OutcomeRow[], { merge: false }>(),
      count(),
      Promise.all(EMPLOYMENT_STATUSES.map(async (s) => [s, await count("employment_status", s)] as const)),
      Promise.all(FEEDBACK_STATUSES.map(async (s) => [s, await count("feedback_status", s)] as const)),
    ]);
    if (result.error) throw new Error(result.error.message);
    const stages = await getStages(result.data.map((row) => row.id));

    return Response.json(
      {
        rows: result.data.map((row) => ({
          ...row,
          verification_stage: stages.get(row.id),
          // Calls are placed by outcome ID, so the browser never needs full contact details.
          profile: {
            ...row.profile,
            email: maskEmail(row.profile.email),
            primary_phone: maskPhone(row.profile.primary_phone),
            secondary_phone: maskPhone(row.profile.secondary_phone),
          },
        })),
        pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) },
        kpis: { total, employment: Object.fromEntries(employment), feedback: Object.fromEntries(feedback) },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("[admin/outcomes]", error);
    return Response.json({ error: "Could not load outcomes. Please try again." }, { status: 500 });
  }
}

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}
