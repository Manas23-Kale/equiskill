import type { NextRequest } from "next/server";
import { answerReport, badRequest } from "@/lib/reports/respond";
import { VIEWS, type ViewName } from "@/lib/reports/views";

/** One module of the analytics page, for the chosen filters. */
export async function GET(request: NextRequest) {
  return answerReport(request, "admin/analytics", async (data, { labels }, params) => {
    const view = params.get("view") || "overview";
    if (!Object.hasOwn(VIEWS, view)) return badRequest("Choose a view from the list.");
    const sections = await VIEWS[view as ViewName](data);
    return Response.json({ view, filters: labels, sections, generated_at: new Date().toISOString() });
  });
}
