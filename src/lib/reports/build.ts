import "server-only";
import { demoIsOn } from "@/lib/demo";
import type { Block, ReportSection } from "@/lib/reports/blocks";
import type { ReportData } from "@/lib/reports/data";
import { getRecommendations } from "@/lib/reports/recommendations";
import type { Category, Recommendation } from "@/lib/reports/recommendationTypes";
import { REPORT_TYPES, type ReportType } from "@/lib/reports/reportTypes";
import { cohortAnalysis, courseProviders, employmentTrends, outcomeAnalysis, overview, programImpact, skillGaps } from "@/lib/reports/views";

export interface Report {
  title: string;
  labels: [name: string, value: string][];
  generatedAt: Date;
  sampleData: boolean;
  sections: ReportSection[];
  recommendations: Recommendation[];
  /** How many fired before the list was shortened. */
  recommendationTotal: number;
}

type View = (data: ReportData) => Promise<ReportSection[]>;

const SUMMARY_ROWS = 8;

/** Keeps the summary short. Batches are oldest first, so their latest rows are kept. */
function shorten(block: Block): Block {
  if ((block.kind !== "table" && block.kind !== "heat") || block.rows.length <= SUMMARY_ROWS) return block;
  if (block.kind === "heat") return { ...block, title: `${block.title}, latest ${SUMMARY_ROWS}`, rows: block.rows.slice(-SUMMARY_ROWS) };
  return { ...block, title: `${block.title}, first ${SUMMARY_ROWS}`, rows: block.rows.slice(0, SUMMARY_ROWS) };
}

/** null = every category. */
const CONTENTS: Record<ReportType, { views: View[]; categories: Category[] | null }> = {
  outcomes: { views: [outcomeAnalysis, employmentTrends], categories: ["Employment", "Retention"] },
  skills: { views: [skillGaps], categories: ["Skill Gap"] },
  courses: { views: [courseProviders], categories: ["Course/Program", "Skill Gap"] },
  program: { views: [programImpact, cohortAnalysis], categories: ["Course/Program", "Retention"] },
  executive: {
    // The first section of each module: its key figures and main chart.
    views: [overview, ...[programImpact, cohortAnalysis, outcomeAnalysis, employmentTrends, skillGaps, courseProviders].map(
      (view): View => async (data) => (await view(data)).slice(0, 1).map((section) => ({ ...section, blocks: section.blocks.map(shorten) })))],
    categories: null,
  },
};
const MAX_RECOMMENDATIONS = 10;

export async function buildReport(type: ReportType, data: ReportData, labels: Report["labels"], generatedAt: Date): Promise<Report> {
  const { views, categories } = CONTENTS[type];
  const [sections, all] = await Promise.all([Promise.all(views.map((view) => view(data))), getRecommendations(data)]);
  const matching = all.filter((item) => !categories || categories.includes(item.category));
  return {
    title: REPORT_TYPES[type], labels, generatedAt, sampleData: demoIsOn(), sections: sections.flat(),
    recommendations: matching.slice(0, MAX_RECOMMENDATIONS), recommendationTotal: matching.length,
  };
}
