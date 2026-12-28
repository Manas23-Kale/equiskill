import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/input";
import { findJobs } from "@/lib/jobs";

const PAGE_SIZE = 50;

/** Public. Optional filters: search (title), state, district, sector, type (job or program), id, page. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const text = (name: string) => params.get(name)?.trim() || undefined;
  const type = text("type");
  const page = Number(params.get("page") ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 100_000) {
    return Response.json({ error: "page must be a positive whole number" }, { status: 400 });
  }
  if (type && type !== "job" && type !== "program") {
    return Response.json({ error: "type must be job or program" }, { status: 400 });
  }

  const id = text("id");
  if (id && !isUuid(id)) return Response.json({ error: "id is not valid" }, { status: 400 });

  try {
    const filters = { ids: id ? [id] : undefined, search: text("search"), district: text("district"), state: text("state")?.toUpperCase(), sector: text("sector"), type };
    // One extra row shows whether another page exists.
    const jobs = await findJobs(filters, (page - 1) * PAGE_SIZE, PAGE_SIZE + 1);
    return Response.json({ jobs: jobs.slice(0, PAGE_SIZE), page, has_more: jobs.length > PAGE_SIZE });
  } catch (error) {
    console.error("[jobs]", error);
    return Response.json({ error: "Could not load jobs. Please try again." }, { status: 500 });
  }
}
