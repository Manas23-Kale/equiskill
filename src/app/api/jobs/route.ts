import type { NextRequest } from "next/server";
import { supabaseClient } from "@/lib/supabaseClient";

const PAGE_SIZE = 50;

/** Public. Optional filters: state, sector, page. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const state = params.get("state")?.trim().toUpperCase();
  const sector = params.get("sector")?.trim();
  const page = Number(params.get("page") ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 100_000) {
    return Response.json({ error: "page must be a positive whole number" }, { status: 400 });
  }

  // RLS enforces the open and verified rules too; stating them keeps the query clear.
  let query = supabaseClient
    .from("jobs")
    .select("id, title, sector, state, district, min_salary, max_salary, company:companies!inner(id, name)")
    .eq("status", "open")
    .eq("company.verified", true);
  if (state) query = query.eq("state", state);
  if (sector) query = query.eq("sector", sector);

  // One extra row shows whether another page exists.
  const from = (page - 1) * PAGE_SIZE;
  const { data, error } = await query.order("title").order("id").range(from, from + PAGE_SIZE);
  if (error) {
    console.error("[jobs]", error.message);
    return Response.json({ error: "Could not load jobs. Please try again." }, { status: 500 });
  }
  return Response.json({ jobs: data.slice(0, PAGE_SIZE), page, has_more: data.length > PAGE_SIZE });
}
