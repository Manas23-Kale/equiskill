import type { NextRequest } from "next/server";
import { STATES } from "@/lib/reference";
import { getRecommendations } from "@/lib/reports/recommendations";
import { CATEGORIES, PRIORITIES, SORTS, TARGETS, type Recommendation, type Sort } from "@/lib/reports/recommendationTypes";
import { answerReport, badRequest } from "@/lib/reports/respond";

const text = (value: string | null) => value ?? "\uffff";
const COMPARE: Record<Sort, (a: Recommendation, b: Recommendation) => number> = {
  score: (a, b) => b.score - a.score,
  score_low: (a, b) => a.score - b.score,
  category: (a, b) => a.category.localeCompare(b.category),
  state: (a, b) => text(a.state && STATES[a.state]).localeCompare(text(b.state && STATES[b.state])),
  sector: (a, b) => text(a.sector).localeCompare(text(b.sector)),
  target: (a, b) => a.target.name.localeCompare(b.target.name),
};

/**
 * The report filters choose which records the rules look at. category, priority, target, in_state,
 * in_sector and sort then pick and order what is returned.
 */
export async function GET(request: NextRequest) {
  return answerReport(request, "admin/recommendations", async (data, { labels }, params) => {
    const choices = { category: CATEGORIES, priority: PRIORITIES, target: Object.keys(TARGETS), sort: Object.keys(SORTS) };
    for (const [name, allowed] of Object.entries(choices)) {
      const value = params.get(name);
      if (value && !(allowed as readonly string[]).includes(value)) return badRequest(`Choose a ${name} from the list.`);
    }
    const [category, priority, target, state, sector] = ["category", "priority", "target", "in_state", "in_sector"].map((name) => params.get(name));
    const all = await getRecommendations(data);
    const items = all
      .filter((item) =>
        (!category || item.category === category) && (!priority || item.priority === priority) && (!target || item.target.type === target) &&
        (!state || item.state === state) && (!sector || item.sector === sector))
      // The list is already in score order, so equal items stay that way.
      .sort(COMPARE[(params.get("sort") || "score") as Sort]);
    const present = (key: "state" | "sector") => [...new Set(all.flatMap((item) => item[key] ?? []))].sort();
    return Response.json({ filters: labels, total: all.length, items, states: present("state"), sectors: present("sector"), generated_at: new Date().toISOString() });
  });
}
