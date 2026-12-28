import "server-only";
import { STATES } from "@/lib/reference";
import { everyMonth, HIDDEN_NOTE, monthLabel, show, type Block, type ReportSection, type Value } from "@/lib/reports/blocks";
import { jobsAreNarrowed, type Group, type Offer, type ReportData, type SkillRow } from "@/lib/reports/data";
import { count, measure, rate } from "@/lib/reports/privacy";

const MAX_BARS = 12;
const MAX_ROWS = 40;
const STAGES = [3, 6, 12] as const;

const stateName = (code: string | null) => (code ? (STATES[code] ?? code) : "Several");
const firstOf = (shown: number, total: number, what: string) => (total > shown ? `The first ${shown} of ${total} ${what} are shown.` : undefined);
const topBars = (total: number, what: string) => firstOf(MAX_BARS, total, what);

export const EMPTY_GROUP: Group = {
  key: "all", label: "all", state: null, sector: null, learners: 0, completed: 0, dropped: 0, placed: 0, working: 0,
  verified: 0, confirmed: 0, proof: 0, reached_3: 0, reached_6: 0, reached_12: 0, kept_3: 0, kept_6: 0, kept_12: 0,
  left_3: 0, left_6: 0, left_12: 0,
};

export const totalOf = async (data: ReportData) => (await data.groups("all"))[0] ?? EMPTY_GROUP;
export const completionRate = (group: Group) => rate(group.completed, group.completed + group.dropped);
export const placementRate = (group: Group) => rate(group.placed, group.completed);

/** Share who stayed N months, of placed graduates whose result is known. */
export function keptRate(group: Group, months: (typeof STAGES)[number]): Value {
  const kept = group[`kept_${months}`];
  const known = kept + group[`left_${months}`];
  if (group.placed === 0) return "none";
  if (group.placed < 5) return "hidden";
  return known < 5 ? "early" : rate(kept, known);
}

const NO_LEARNERS: ReportSection = {
  title: "Learners",
  blocks: [{ kind: "note", title: "No learners match these filters.", text: "Change or clear the filters." }],
};
const RATE_NOTE =
  "Completed: of people who finished or dropped out. Found work: of graduates. Months in work: of placed graduates whose record began long enough ago to know (the milestone plus 6 months).";

/** Leaves out groups under 5 people, and says how many there were. */
function largeGroups(groups: Group[], what: string) {
  const shown = groups.filter(({ learners }) => learners >= 5).sort((a, b) => b.learners - a.learners);
  const small = groups.length - shown.length;
  return { shown, note: [firstOf(MAX_ROWS, shown.length, what), small > 0 && `${what[0].toUpperCase()}${what.slice(1)} with fewer than 5 learners, not shown: ${small}.`].filter(Boolean).join(" ") || undefined };
}

const GROUP_COLUMNS = [
  { label: "Learners", format: "number" }, { label: "Completed", format: "percent" }, { label: "Found work", format: "percent" },
  { label: "3 months in work", format: "percent" }, { label: "6 months", format: "percent" }, { label: "12 months", format: "percent" },
] as const;
const groupCells = (group: Group): Value[] => [count(group.learners), completionRate(group), placementRate(group), ...STAGES.map((m) => keptRate(group, m))];

function groupTable(title: string, heading: string, groups: Group[], name: (group: Group) => string, note?: string): Block {
  return {
    kind: "table", title, note, columns: [{ label: heading }, ...GROUP_COLUMNS],
    rows: groups.slice(0, MAX_ROWS).map((group) => [name(group), ...groupCells(group)]),
  };
}

// ---------------------------------------------------------------------------
// The six modules
// ---------------------------------------------------------------------------

export async function programImpact(data: ReportData): Promise<ReportSection[]> {
  const [total, readiness, providers] = await Promise.all([totalOf(data), data.readiness(), data.groups("provider")]);
  if (total.learners === 0) return [NO_LEARNERS];
  const { shown, note } = largeGroups(providers, "training providers");
  const overall = readiness.find((row) => row.sector === null);
  const before = overall ? measure(overall.finished_before, overall.finished) : "none";
  const after = overall ? measure(overall.finished_after, overall.finished) : "none";
  const change = typeof before === "number" && typeof after === "number" ? Math.round((after - before) * 10) / 10 : after;
  const steps: [string, number][] = [
    ["Enrolled", total.learners], ["Completed training", total.completed], ["Found work", total.placed],
    ...STAGES.map((m): [string, number] => [`${m} months in work`, total[`reached_${m}`]]),
  ];

  return [
    {
      title: "Program impact",
      blocks: [
        { kind: "kpis", items: [
          { label: "Learners", value: show(count(total.learners), "number") },
          { label: "Completed training", value: show(completionRate(total), "percent"), note: "Of those who finished or dropped out" },
          { label: "Found work", value: show(placementRate(total), "percent"), note: "Of graduates" },
          { label: "Kept work 6 months", value: show(keptRate(total, 6), "percent"), note: "Where the result is known" },
          { label: "Readiness change", value: typeof change === "number" ? `${change > 0 ? "+" : ""}${change} points` : show(change, "score"), note: "First score to today" },
        ] },
        { kind: "bars", title: "From enrolment to 12 months in work", headings: ["Step", "People"], format: "number",
          rows: steps.map(([label, people]) => ({ label, value: count(people) })),
          note: "After enrolment, each step counts graduates only. Recent hires have not had time to reach later steps." },
      ],
    },
    {
      title: "Readiness before and after training",
      intro: "Compares the first readiness score on record, taken during training, with today's score, for people who have since graduated. Graduating itself adds 15 of the 100 points.",
      blocks: overall && overall.finished > 0 ? [
        { kind: "series", shape: "bars", title: "Average readiness score by sector", heading: "Sector", format: "score", names: ["Before", "After"],
          rows: readiness.filter((row) => row.sector !== null && row.finished > 0).map((row) => ({
            label: row.sector ?? "", values: [measure(row.finished_before, row.finished), measure(row.finished_after, row.finished)] })) },
        { kind: "table", title: "Average readiness score, out of 100", columns: [{ label: "Group" }, { label: "People", format: "number" }, { label: "First score", format: "score" }, { label: "Score today", format: "score" }],
          rows: [
            ["Graduated since the first score", count(overall.finished), before, after],
            ["Everyone with a first score", count(overall.people), measure(overall.before, overall.people), measure(overall.after, overall.people)],
          ] },
      ] : [{ kind: "note", title: "No before and after scores yet.", text: "They need people whose first score was recorded in training and who have graduated since." }],
    },
    {
      title: "Training programs compared",
      blocks: shown.length === 0 ? [{ kind: "note", title: "No training provider has 5 or more learners here." }] : [
        { kind: "series", shape: "bars", title: "Completed training and found work", heading: "Training provider", format: "percent", names: ["Completed", "Found work"],
          rows: shown.slice(0, MAX_BARS).map((group) => ({ label: group.label, values: [completionRate(group), placementRate(group)] })),
          note: topBars(shown.length, "training providers, largest first,") },
        groupTable("Training providers, largest first", "Training provider", shown, (group) => group.label, [note, RATE_NOTE, HIDDEN_NOTE].filter(Boolean).join(" ")),
      ],
    },
  ];
}

export async function cohortAnalysis(data: ReportData): Promise<ReportSection[]> {
  const cohorts = await data.groups("cohort");
  if (cohorts.length === 0) return [NO_LEARNERS];
  const recent = cohorts.slice(-MAX_ROWS);
  return [
    {
      title: "Cohort analysis",
      intro: "Each batch is the people whose record began in the same month.",
      blocks: [
        { kind: "series", shape: "line", title: "Results by enrolment month", heading: "Batch", format: "percent", names: ["Completed", "Found work", "6 months in work"],
          rows: everyMonth(recent.map((group) => group.key)).map((month) => {
            const group = recent.find((row) => row.key === month) ?? EMPTY_GROUP;
            return { label: monthLabel(month), values: [completionRate(group), placementRate(group), keptRate(group, 6)] };
          }) },
        { kind: "heat", title: "Batch by batch", heading: "Batch (learners)", format: "percent", columns: GROUP_COLUMNS.slice(1).map(({ label }) => label),
          rows: recent.map((group) => ({ label: `${monthLabel(group.key)} (${show(count(group.learners), "number")})`, values: groupCells(group).slice(1) })),
          note: [firstOf(MAX_ROWS, cohorts.length, "batches")?.replace("first", "latest"), RATE_NOTE, HIDDEN_NOTE].filter(Boolean).join(" ") },
      ],
    },
  ];
}

const offerKind = (offer: Offer) => (offer.kind === "course" ? "Course" : "Skilling program");

export async function courseProviders(data: ReportData): Promise<ReportSection[]> {
  const { offers, providers, ...total } = await data.courses();
  if (offers.length === 0) {
    return [{ title: "Course providers", blocks: [{ kind: "note", title: "No courses or skilling programs match these filters." }] }];
  }
  return [
    {
      title: "Course providers",
      intro: "Covers courses on employers' own websites and skilling programs listed here.",
      blocks: [
        { kind: "kpis", items: [
          { label: "Courses and programs", value: show(offers.length, "number") },
          { label: "Interested candidates", value: show(count(total.interested), "number"), note: "Opened a course or applied" },
          { label: "Certificates added", value: show(count(total.certificates), "number"), note: "Title matches the course" },
          { label: "Learners in work now", value: show(rate(total.working, total.learners), "percent"), note: "Not proof that a course caused it" },
        ] },
        { kind: "bars", title: "Interested candidates", headings: ["Course or program", "Candidates"], format: "number",
          rows: offers.slice(0, MAX_BARS).map((offer) => ({ label: offer.title, value: count(offer.interested) })), note: topBars(offers.length, "courses and programs") },
        { kind: "table", title: "Courses and skilling programs",
          columns: [{ label: "Course or program" }, { label: "Provider" }, { label: "Sector" }, { label: "Interested", format: "number" }, { label: "Certificates", format: "number" },
            { label: "Learners in work", format: "percent" }, { label: "Open jobs asking for its skills", format: "percent" }],
          rows: offers.slice(0, MAX_ROWS).map((offer) => [
            `${offer.title} (${offerKind(offer)}${offer.status === "closed" ? ", closed" : ""})`, offer.company, offer.sector, count(offer.interested), count(offer.certificates),
            rate(offer.working, offer.learners), offer.jobs_total === 0 ? "none" : Math.round((offer.jobs_matching / offer.jobs_total) * 100)]),
          note: ["Learners opened the course, were selected for the program, or added its certificate. Certificates are added by candidates and are not checked. Jobs are those in the same sector.",
            firstOf(MAX_ROWS, offers.length, "courses and programs"), HIDDEN_NOTE].filter(Boolean).join(" ") },
      ],
    },
    {
      title: "Providers compared",
      blocks: [
        { kind: "table", title: "Companies offering courses and programs",
          columns: [{ label: "Provider" }, { label: "Offers", format: "number" }, { label: "Interested", format: "number" }, { label: "Learners", format: "number" }, { label: "Certificates", format: "number" }, { label: "Learners in work", format: "percent" }],
          rows: providers.slice(0, MAX_ROWS).map((row) => [row.company, row.offers, count(row.interested), count(row.learners), count(row.certificates), rate(row.working, row.learners)]),
          note: firstOf(MAX_ROWS, providers.length, "providers") },
      ],
    },
  ];
}

export interface SkillGapRow extends SkillRow {
  demand: number;
  supply: number;
  gap: number;
}

/** Gaps in percentage points, largest first. Needs 5 candidates with saved skills in the sector. */
export function rankSkills(rows: SkillRow[]): SkillGapRow[] {
  return rows
    .filter((row) => row.people_total >= 5)
    .map((row) => {
      const demand = Math.round((row.jobs_asking / row.jobs_total) * 100);
      const supply = Math.round((row.people_with / row.people_total) * 100);
      return { ...row, demand, supply, gap: demand - supply };
    })
    .sort((a, b) => b.gap - a.gap || b.jobs_asking - a.jobs_asking || a.skill.localeCompare(b.skill));
}

const severity = (gap: number) => (gap >= 60 ? "Severe" : gap >= 30 ? "High" : gap > 0 ? "Moderate" : "None");

export async function skillGaps(data: ReportData): Promise<ReportSection[]> {
  const rows = await data.skills();
  const areaWide = rows.filter((row) => row.state === null);
  const ranked = rankSkills(areaWide);
  const short = ranked.filter((row) => row.gap > 0);
  const sectors = [...new Set(areaWide.map((row) => row.sector))].sort();
  const byState = rankSkills(rows.filter((row) => row.state !== null));
  const states = [...new Set(rows.flatMap((row) => row.state ?? []))].sort((a, b) => stateName(a).localeCompare(stateName(b)));
  if (ranked.length === 0) {
    return [{ title: "Skill gaps", blocks: [{ kind: "note", title: "No skill gaps to show.", text: "Open jobs that list skills, and at least 5 candidates in the sector with saved skills, are needed." }] }];
  }
  const worst = (group: SkillGapRow[]): (Value | string)[] => {
    const top = group.find((row) => row.gap > 0);
    return top ? [top.skill, top.sector, top.demand, top.supply, top.gap] : ["No gap", "", "none", "none", "none"];
  };
  const averageGap = (group: SkillGapRow[]): Value => (group.length === 0 ? "none" : Math.round(group.reduce((sum, row) => sum + Math.max(0, row.gap), 0) / group.length));

  return [
    {
      title: "Skill gaps",
      intro: "The gap is the share of jobs in a sector that ask for a skill, minus the share of that sector's candidates who list it. Both come from records on this site, not from a labour market survey.",
      blocks: [
        { kind: "kpis", items: [
          { label: "Skills in shortage", value: show(short.length, "number"), note: `Of ${ranked.length} that jobs ask for` },
          { label: "Severe shortages", value: show(short.filter((row) => row.gap >= 60).length, "number"), note: "Gap of 60 points or more" },
          { label: "Largest gap", value: short[0] ? `${short[0].gap} points` : "None", note: short[0]?.skill },
        ] },
        { kind: "bars", title: "Largest gaps, in percentage points", headings: ["Skill", "Gap"], format: "score",
          rows: short.slice(0, MAX_BARS).map((row) => ({ label: row.skill, value: row.gap })), note: topBars(short.length, "skills in shortage") },
        { kind: "table", title: "Demand and supply, most severe first",
          columns: [{ label: "Skill" }, { label: "Sector" }, { label: "Jobs asking", format: "number" }, { label: "Demand", format: "percent" }, { label: "Supply", format: "percent" },
            { label: "With a certificate", format: "percent" }, { label: "Gap (points)", format: "score" }, { label: "Shortage" }],
          rows: ranked.slice(0, MAX_ROWS).map((row) => [row.skill, row.sector, row.jobs_asking, row.demand, row.supply, rate(row.certified, row.people_total), row.gap, severity(row.gap)]),
          note: [firstOf(MAX_ROWS, ranked.length, "skills"), "Certificates are added by candidates and are not checked."].filter(Boolean).join(" ") },
      ],
    },
    {
      title: "Shortages by sector and state",
      blocks: [
        { kind: "table", title: "By sector", columns: [{ label: "Sector" }, { label: "Average gap (points)", format: "score" }, { label: "Scarcest skill" }, { label: "Demand", format: "percent" }, { label: "Supply", format: "percent" }, { label: "Gap (points)", format: "score" }],
          rows: sectors.map((sector) => {
            const group = ranked.filter((row) => row.sector === sector);
            const [skill, , ...figures] = worst(group);
            return [sector, averageGap(group), skill, ...figures];
          }) },
        { kind: "table", title: "By state", columns: [{ label: "State" }, { label: "Average gap (points)", format: "score" }, { label: "Scarcest skill" }, { label: "Sector" }, { label: "Demand", format: "percent" }, { label: "Supply", format: "percent" }, { label: "Gap (points)", format: "score" }],
          rows: states.map((state) => {
            const group = byState.filter((row) => row.state === state);
            return [stateName(state), averageGap(group), ...worst(group)];
          }) },
      ],
    },
  ];
}

export async function employmentTrends(data: ReportData): Promise<ReportSection[]> {
  const jobs = await data.employment();
  const comparable = !jobsAreNarrowed(data);
  const cells = comparable ? jobs.cells : jobs.cells.filter((cell) => cell.open_jobs > 0);
  const states = [...new Set(cells.map((cell) => cell.state))].sort((a, b) => stateName(a).localeCompare(stateName(b)));
  const sectors = [...new Set(cells.map((cell) => cell.sector))].sort();
  const cellOf = (state: string, sector: string) => jobs.cells.find((cell) => cell.state === state && cell.sector === sector);
  const perJob = (cell?: { open_jobs: number; seekers: number }): Value =>
    !cell || cell.open_jobs === 0 ? "none" : cell.seekers > 0 && cell.seekers < 5 ? "hidden" : Math.round((cell.seekers / cell.open_jobs) * 10) / 10;
  const sent = jobs.applied;
  const dated = "from" in data.filters || "to" in data.filters;

  return [
    {
      title: "Employment",
      blocks: [
        { kind: "kpis", items: [
          { label: "Open jobs", value: show(jobs.open, "number"), note: dated ? "Open at any time in the dates" : "Now" },
          { label: "Closed jobs", value: show(jobs.closed, "number"), note: dated ? "Closed in the dates" : "Closed or filled" },
          { label: "Applications", value: show(count(sent), "number") },
          { label: "Hired", value: show(count(jobs.hired), "number"), note: "Selected through this site" },
          { label: "Time to hire", value: show(measure(jobs.median_days, jobs.timed), "days"), note: `Middle value. Average: ${show(measure(jobs.average_days, jobs.timed), "days")}` },
        ] },
        ...(jobs.months.length > 0 ? [{
          kind: "series", shape: "line", title: "Jobs posted and people hired each month", heading: "Month", format: "number", names: ["Jobs posted", "Hired"],
          rows: everyMonth(jobs.months.map((row) => row.month)).map((month) => {
            const row = jobs.months.find((item) => item.month === month);
            return { label: monthLabel(month), values: [row?.posted ?? 0, count(row?.hired ?? 0)] };
          }),
          note: jobs.undated > 0 ? `Jobs left out of the monthly figures because their opening date was not recorded: ${jobs.undated}.` : undefined,
        } satisfies Block] : []),
        ...(sent > 0 ? [{
          kind: "bars", title: "From application to hire", headings: ["Step", "Applications"], format: "number",
          rows: [["Applied", sent], ["Reviewed", jobs.reviewed], ["Shortlisted", jobs.shortlisted], ["Hired", jobs.hired]].map(([label, n]) => ({ label: String(label), value: count(Number(n)) })),
        } satisfies Block, {
          kind: "table", title: "Conversion by sector",
          columns: [{ label: "Sector" }, { label: "Applications", format: "number" }, { label: "Shortlisted", format: "percent" }, { label: "Hired", format: "percent" }, { label: "Middle time to hire", format: "days" }],
          rows: jobs.sectors.map((row) => [row.sector, count(row.applied), rate(row.shortlisted, row.applied), rate(row.hired, row.applied), measure(row.median_days, row.timed)]),
          note: HIDDEN_NOTE,
        } satisfies Block] : [{ kind: "note", title: "No applications match these filters." } satisfies Block]),
      ],
    },
    {
      title: "Where the demand is",
      blocks: states.length === 0 ? [{ kind: "note", title: "No open jobs or job seekers match these filters." }] : [
        { kind: "heat", title: "Open jobs", heading: "State", format: "number", columns: sectors,
          rows: states.map((state) => ({ label: stateName(state), values: sectors.map((sector) => cellOf(state, sector)?.open_jobs ?? 0) })) },
        ...(!comparable ? [] : [{ kind: "heat", title: "Job seekers for each open job", heading: "State", format: "ratio", columns: sectors,
          rows: states.map((state) => ({ label: stateName(state), values: sectors.map((sector) => perJob(cellOf(state, sector))) })),
          note: "Under 2 means employers may struggle to hire. No data means there are no open jobs. Job seekers are candidates recorded as unemployed." } satisfies Block]),
      ],
    },
  ];
}

const BANDS: Record<string, string> = {
  1: "Under ₹10,000", 2: "₹10,000 to ₹14,999", 3: "₹15,000 to ₹19,999", 4: "₹20,000 to ₹24,999", 5: "₹25,000 to ₹29,999", 6: "₹30,000 and over",
};
const REASONS: Record<string, string> = {
  in_training: "Still in training",
  dropped_out: "Dropped out of training",
  left_work: "Had work, then left",
  not_looking: "Not looking for work",
  no_skills: "No skills saved",
  not_applied: "Has not applied for a job here",
  not_selected: "Applied, not hired yet",
};

export async function outcomeAnalysis(data: ReportData): Promise<ReportSection[]> {
  const [total, outcomes, states, sectors, companies] = await Promise.all([
    totalOf(data), data.outcomes(), data.groups("state"), data.groups("sector"), data.groups("company"),
  ]);
  if (total.learners === 0) return [NO_LEARNERS];
  const checked = total.verified + total.confirmed;
  const pay = outcomes.pay.find((row) => row.sector === null);
  const employers = companies.filter((group) => group.placed >= 5).sort((a, b) => b.placed - a.placed);

  return [
    {
      title: "Outcomes",
      blocks: [
        { kind: "kpis", items: [
          { label: "Found work, as reported", value: show(placementRate(total), "percent"), note: "Of graduates" },
          { label: "Found work, checked", value: show(rate(checked, total.completed), "percent"), note: "Employer confirmed or verified" },
          { label: "Kept work 6 months", value: show(keptRate(total, 6), "percent"), note: "Where the result is known" },
          { label: "Kept work 12 months", value: show(keptRate(total, 12), "percent"), note: "Where the result is known" },
          { label: "Middle monthly pay", value: show(measure(pay?.middle ?? null, pay?.people ?? 0), "inr"), note: "People in work" },
        ] },
        { kind: "bars", title: "How far each placement is checked", headings: ["Check", "Placed graduates"], format: "number",
          rows: [["Self-reported only", total.placed - checked - total.proof], ["Proof attached, not checked", total.proof], ["Employer confirmed", total.confirmed], ["Verified by a reviewer", total.verified]]
            .map(([label, n]) => ({ label: String(label), value: count(Number(n)) })) },
      ],
    },
    {
      title: "Pay",
      blocks: pay ? [
        { kind: "bars", title: "Monthly pay of people in work", headings: ["Monthly pay", "People"], format: "number",
          rows: Object.entries(BANDS).map(([band, label]) => ({ label, value: count(outcomes.bands[band] ?? 0) })) },
        { kind: "table", title: "Monthly pay by sector", columns: [{ label: "Sector" }, { label: "People", format: "number" }, { label: "Lower quarter", format: "inr" }, { label: "Middle", format: "inr" }, { label: "Upper quarter", format: "inr" }],
          rows: outcomes.pay.filter((row) => row.sector !== null).map((row) => [row.sector ?? "", count(row.people), measure(row.low, row.people), measure(row.middle, row.people), measure(row.high, row.people)]),
          note: "A quarter of people earn less than the lower figure, and a quarter earn more than the upper one." },
      ] : [{ kind: "note", title: "No pay is recorded for these learners." }],
    },
    {
      title: "People not in work now",
      intro: "Worked out from each person's record, not stated by them. Each person is counted once, under the first reason that applies.",
      blocks: [{ kind: "bars", title: "Where people dropped off", headings: ["Reason", "People"], format: "number",
        rows: Object.entries(REASONS).map(([key, label]) => ({ label, value: count(outcomes.reasons[key] ?? 0) })) }],
    },
    {
      title: "Results by place, sector and employer",
      blocks: [
        groupTable("By state", "State", states, (group) => stateName(group.key)),
        groupTable("By sector", "Sector", sectors, (group) => group.key),
        ...(employers.length > 0 ? [{
          kind: "table", title: "Staying in work, by employer",
          columns: [{ label: "Company" }, { label: "State" }, { label: "Placed graduates", format: "number" }, { label: "3 months", format: "percent" }, { label: "6 months", format: "percent" }, { label: "12 months", format: "percent" }],
          rows: employers.slice(0, MAX_ROWS).map((group) => [group.label, stateName(group.state), group.placed, ...STAGES.map((m) => keptRate(group, m))]),
          note: ["Companies with fewer than 5 placed graduates are left out.", firstOf(MAX_ROWS, employers.length, "companies"), RATE_NOTE, HIDDEN_NOTE].filter(Boolean).join(" "),
        } satisfies Block] : []),
      ],
    },
  ];
}

export async function overview(data: ReportData): Promise<ReportSection[]> {
  const [total, jobs, states, skills] = await Promise.all([totalOf(data), data.employment(), data.groups("state"), data.skills()]);
  const short = rankSkills(skills.filter((row) => row.state === null)).filter((row) => row.gap > 0);
  return [{
    title: "Overview",
    blocks: [
      { kind: "kpis", items: [
        { label: "Learners", value: show(count(total.learners), "number") },
        { label: "Completed training", value: show(completionRate(total), "percent") },
        { label: "Found work", value: show(placementRate(total), "percent"), note: "Of graduates, as reported" },
        { label: "Kept work 6 months", value: show(keptRate(total, 6), "percent"), note: "Where the result is known" },
        { label: "Open jobs", value: show(jobs.open, "number") },
        { label: "Hired here", value: show(count(jobs.hired), "number"), note: "Selected through this site" },
      ] },
      ...(states.length > 0 ? [{
        kind: "series", shape: "bars", title: "Found work and stayed 6 months, by state", heading: "State", format: "percent", names: ["Found work", "6 months in work"],
        rows: states.map((group) => ({ label: stateName(group.key), values: [placementRate(group), keptRate(group, 6)] })),
      } satisfies Block] : [{ kind: "note", title: "No learners match these filters." } satisfies Block]),
      ...(short.length > 0 ? [{
        kind: "bars", title: "Largest skill gaps, in percentage points", headings: ["Skill", "Gap"], format: "score",
        rows: short.slice(0, 8).map((row) => ({ label: row.skill, value: row.gap })),
      } satisfies Block] : []),
    ],
  }];
}

export const VIEWS = {
  overview, program: programImpact, cohorts: cohortAnalysis, courses: courseProviders,
  skills: skillGaps, employment: employmentTrends, outcomes: outcomeAnalysis,
};
export type ViewName = keyof typeof VIEWS;
