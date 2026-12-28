import "server-only";
import { STATES } from "@/lib/reference";
import { monthLabel, show } from "@/lib/reports/blocks";
import { jobsAreNarrowed, type Group, type ReportData } from "@/lib/reports/data";
import { count } from "@/lib/reports/privacy";
import { rankSkills, totalOf } from "@/lib/reports/views";
import { CATEGORIES, TARGETS, type Category, type Recommendation, type Target } from "@/lib/reports/recommendationTypes";

// Fixed rules, no AI model: the same figures always give the same list. Each rule compares one figure
// with one limit below, and says both. Score = 70 x how far past the limit + 30 x how many are affected.

const LIMITS = {
  seekersPerJobLow: 2,
  seekersPerJobHigh: 4,
  waitingShare: 50,
  daysToHire: 21,
  hiredShare: 10,
  /** Share of people expected to stay, by months in work. */
  kept: { 3: 85, 6: 75, 12: 60 },
  skillGap: 30,
  belowAverage: 10,
} as const;
/** Fewest results a percentage needs before a rule trusts it. */
const MIN_BASE = 10;

const share = (part: number, whole: number) => Math.round((part / whole) * 100);
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const people = (n: number) => (count(n) === "hidden" ? "fewer than 5" : show(count(n), "number"));
const list = (names: string[]) => names.slice(0, 3).join(", ");

interface Rule {
  id: string;
  category: Category;
  title: string;
  why: string;
  action: string;
  target: readonly [type: Target, name: string];
  state?: string | null;
  sector?: string | null;
  /** How far past the limit, and how many are affected, each from 0 to 1. */
  severity: number;
  reach: number;
}

function finish({ severity, reach, target: [type, name], state = null, sector = null, ...rule }: Rule): Recommendation {
  const score = Math.round(70 * clamp(severity) + 30 * clamp(reach));
  return { ...rule, score, priority: score >= 60 ? "High" : score >= 35 ? "Medium" : "Low", state, sector, target: { type, name } };
}

async function employmentRules(data: ReportData): Promise<Rule[]> {
  const jobs = await data.employment();
  const rules: Rule[] = [];
  const totals = (key: "state" | "sector") => {
    const groups = new Map<string, { open: number; seekers: number }>();
    for (const cell of jobs.cells) {
      const group = groups.get(cell[key]) ?? { open: 0, seekers: 0 };
      groups.set(cell[key], { open: group.open + cell.open_jobs, seekers: group.seekers + cell.seekers });
    }
    return groups;
  };
  const chosenState = data.filters.state ?? null;
  const comparable = !jobsAreNarrowed(data);

  for (const [sector, { open, seekers }] of comparable ? totals("sector") : []) {
    if (open < 3 || seekers / open >= LIMITS.seekersPerJobLow) continue;
    rules.push({
      id: `few-seekers:${sector}`, category: "Employment", target: ["sector", sector], state: chosenState, sector,
      title: `Find more candidates for ${sector}`,
      why: `${open} open jobs and ${people(seekers)} job seekers. The limit is ${LIMITS.seekersPerJobLow} job seekers for each open job.`,
      action: "Invite graduates of nearby sectors to apply, and ask training providers here to enrol more people in this sector.",
      severity: 1 - seekers / open / LIMITS.seekersPerJobLow, reach: open / 20,
    });
  }
  for (const [state, { open, seekers }] of comparable ? totals("state") : []) {
    if (seekers < MIN_BASE || (open > 0 && seekers / open < LIMITS.seekersPerJobHigh)) continue;
    const name = STATES[state] ?? state;
    rules.push({
      id: `few-jobs:${state}`, category: "Employment", target: ["state", name], state, sector: data.filters.sector ?? null,
      title: `Bring more employers to ${name}`,
      why: `${people(seekers)} job seekers and ${open} open jobs. The limit is ${LIMITS.seekersPerJobHigh} job seekers for each open job.`,
      action: "Ask verified employers in neighbouring states to list jobs here, and plan a job fair.",
      severity: open === 0 ? 1 : seekers / open / 10, reach: seekers / 100,
    });
  }
  for (const company of jobs.companies) {
    const waiting = company.applied > 0 ? share(company.waiting, company.applied) : 0;
    if (company.waiting < 5 || waiting < LIMITS.waitingShare) continue;
    rules.push({
      id: `waiting:${company.company_id}`, category: "Employment", target: ["company", company.name], state: company.state, sector: company.sector,
      title: `Ask ${company.name} to answer its applicants`,
      why: `${waiting}% of its ${company.applied} applications have had no reply. The limit is ${LIMITS.waitingShare}%.`,
      action: "Contact the employer and ask it to review, shortlist or reject each waiting application.",
      severity: waiting / 100, reach: company.waiting / 25,
    });
  }
  for (const row of jobs.sectors) {
    if (row.timed >= 5 && row.median_days !== null && row.median_days > LIMITS.daysToHire) {
      const days = Math.round(row.median_days);
      rules.push({
        id: `slow:${row.sector}`, category: "Employment", target: ["sector", row.sector], state: chosenState, sector: row.sector,
        title: `Shorten hiring in ${row.sector}`,
        why: `Half of its hires took more than ${days} days from application to selection. The limit is ${LIMITS.daysToHire} days.`,
        action: "Share shortlists of candidates with high match scores, and agree a reply time with employers.",
        severity: (days - LIMITS.daysToHire) / 30, reach: row.applied / 50,
      });
    }
    if (row.applied >= MIN_BASE && share(row.hired, row.applied) < LIMITS.hiredShare) {
      rules.push({
        id: `low-hiring:${row.sector}`, category: "Employment", target: ["sector", row.sector], state: chosenState, sector: row.sector,
        title: `Improve matching in ${row.sector}`,
        why: `${share(row.hired, row.applied)}% of ${row.applied} applications led to a hire. The limit is ${LIMITS.hiredShare}%.`,
        action: "Ask employers why applicants are turned down, and guide candidates to jobs that match their skills.",
        severity: 1 - share(row.hired, row.applied) / LIMITS.hiredShare, reach: row.applied / 50,
      });
    }
  }
  return rules;
}

/** The milestone where a group falls furthest short of the limit, if any. */
function retentionShortfall(group: Group) {
  return ([3, 6, 12] as const)
    .map((months) => {
      const left = group[`left_${months}`];
      const known = group[`kept_${months}`] + left;
      return { months, left, known, kept: known < MIN_BASE ? 100 : share(known - left, known) };
    })
    .filter(({ months, kept }) => kept < LIMITS.kept[months])
    .sort((a, b) => LIMITS.kept[b.months] - b.kept - (LIMITS.kept[a.months] - a.kept))
    .at(0);
}

async function retentionRules(data: ReportData): Promise<Rule[]> {
  const kinds: [by: "cohort" | "company" | "sector" | "state", target: Target, action: string][] = [
    ["cohort", "cohort", "Call this batch, starting with people who have left, and offer them open jobs that match their skills."],
    ["company", "company", "Ask the employer why people leave, and call new hires in their first month and just before this milestone."],
    ["sector", "sector", "Compare pay and conditions with sectors where people stay, and brief trainees on what the work is like."],
    ["state", "state", "Plan follow-up calls just before this milestone, and check whether travel or relocation is the cause."],
  ];
  const groups = await Promise.all(kinds.map(([by]) => data.groups(by)));
  return kinds.flatMap(([by, target, action], i) =>
    groups[i].flatMap((group): Rule[] => {
      const worst = retentionShortfall(group);
      if (!worst) return [];
      const name = by === "cohort" ? `Batch ${monthLabel(group.key)}` : by === "state" ? (STATES[group.key] ?? group.key) : group.label;
      const limit = LIMITS.kept[worst.months];
      return [{
        id: `leaving:${by}:${group.key}`, category: "Retention", target: [target, name], state: group.state, sector: group.sector,
        title: `Help people stay in work: ${name}`,
        why: `${worst.kept}% of ${worst.known} placed graduates stayed ${worst.months} months. The limit is ${limit}%.`,
        action, severity: ((limit - worst.kept) / limit) * 1.5, reach: worst.left / 40,
      }];
    }),
  );
}

async function skillRules(data: ReportData): Promise<Rule[]> {
  const [rows, { offers }] = await Promise.all([data.skills(), data.courses()]);
  return rankSkills(rows.filter((row) => row.state === null))
    .filter((row) => row.gap >= LIMITS.skillGap && row.jobs_asking >= 2)
    .map((row) => {
      const teaching = offers.filter((offer) => offer.status === "open" && offer.skills.includes(row.skill.toLowerCase()));
      return {
        id: `skill:${row.sector}:${row.skill}`, category: "Skill Gap", target: ["skill", row.skill], state: data.filters.state ?? null, sector: row.sector,
        title: `Teach ${row.skill}`,
        why: `${row.demand}% of ${row.jobs_total} ${row.sector} jobs ask for it, and ${row.supply}% of candidates there list it: a gap of ${row.gap} points. The limit is ${LIMITS.skillGap}.`,
        action: teaching.length > 0
          ? `Tell candidates about: ${list(teaching.map((offer) => offer.title))}.`
          : "No open course or program here teaches it. Ask a training provider or employer to start one.",
        severity: row.gap / 100, reach: row.jobs_asking / 15,
      };
    });
}

async function courseRules(data: ReportData): Promise<Rule[]> {
  const [total, providers, courses] = await Promise.all([totalOf(data), data.groups("provider"), data.courses()]);
  const rules: Rule[] = [];
  const finished = (group: Group) => group.completed + group.dropped;

  if (providers.length > 1) {
    for (const group of providers) {
      const checks = [
        { what: "completed training", part: group.completed, whole: finished(group), average: share(total.completed, finished(total)) },
        { what: "found work after training", part: group.placed, whole: group.completed, average: share(total.placed, total.completed) },
      ].filter(({ whole }) => whole >= MIN_BASE).map((check) => ({ ...check, value: share(check.part, check.whole) }))
        .filter(({ value, average }) => average - value >= LIMITS.belowAverage)
        .sort((a, b) => b.average - b.value - (a.average - a.value));
      const worst = checks[0];
      if (!worst) continue;
      rules.push({
        id: `provider:${group.key}`, category: "Course/Program", target: ["program", group.label], state: group.state, sector: group.sector,
        title: `Review training at ${group.label}`,
        why: `${worst.value}% of ${worst.whole} people ${worst.what}, against ${worst.average}% across these filters. The limit is ${LIMITS.belowAverage} points below.`,
        action: worst.what.startsWith("completed")
          ? "Ask the provider when and why people drop out, and visit the centre."
          : "Check that the training matches skills that open jobs ask for, and link the provider with local employers.",
        severity: (worst.average - worst.value) / 40, reach: group.learners / 50,
      });
    }
  }

  for (const offer of courses.offers) {
    if (offer.status !== "open" || offer.jobs_total < 3) continue;
    const wanted = share(offer.jobs_matching, offer.jobs_total);
    const base = { category: "Course/Program", target: [offer.kind === "course" ? "course" : "program", offer.title], state: null, sector: offer.sector } as const;
    if (offer.jobs_matching === 0) {
      rules.push({
        ...base, id: `not-wanted:${offer.id}`, title: `Update ${offer.title}`,
        why: `None of the ${offer.jobs_total} open ${offer.sector} jobs ask for a skill it teaches. The limit is at least 1.`,
        action: `Ask ${offer.company} to add skills that employers want, or to close it.`,
        severity: 0.6, reach: offer.interested / 50,
      });
    } else if (wanted >= 50 && offer.interested < 5) {
      rules.push({
        ...base, id: `promote:${offer.id}`, title: `Promote ${offer.title}`,
        why: `${wanted}% of ${offer.jobs_total} open ${offer.sector} jobs ask for a skill it teaches, but ${people(offer.interested)} candidates have shown interest. The limit is 5.`,
        action: "Announce it to candidates in this sector, and ask training providers to mention it.",
        severity: wanted / 100, reach: offer.jobs_matching / 20,
      });
    }
  }
  return rules;
}

export async function getRecommendations(data: ReportData): Promise<Recommendation[]> {
  const rules = (await Promise.all([employmentRules(data), retentionRules(data), skillRules(data), courseRules(data)])).flat();
  return rules.map(finish).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export const isCategory = (value: string): value is Category => (CATEGORIES as readonly string[]).includes(value);
export const isTarget = (value: string): value is Target => Object.hasOwn(TARGETS, value);
