import "server-only";
import type { NextRequest } from "next/server";
import { denyUnlessRole } from "@/lib/auth";
import { errorResponse, SetupError } from "@/lib/database";
import { createReportData, type ReportData } from "@/lib/reports/data";
import { readFilters, type ReportFilters } from "@/lib/reports/filters";

export const badRequest = (error: string) => Response.json({ error }, { status: 400 });

/** For the reviewer's report routes: checks the login and the filters, then hands over the data. */
export async function answerReport(
  request: NextRequest,
  label: string,
  answer: (data: ReportData, filters: ReportFilters, params: URLSearchParams) => Promise<Response>,
): Promise<Response> {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;
  const params = request.nextUrl.searchParams;
  try {
    const { filters, problem } = await readFilters(params);
    if (problem !== undefined) return badRequest(problem);
    const response = await answer(createReportData(filters.database), filters, params);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    return errorResponse(label, error instanceof SetupError ? new SetupError(ANALYTICS_SETUP) : error);
  }
}

export const ANALYTICS_SETUP = "Analytics is not set up yet. Run supabase/phase9_analytics.sql in Supabase first, after the earlier phase files.";
