// Shared by the server and the page, so it must stay free of server code.

export const CATEGORIES = ["Employment", "Retention", "Skill Gap", "Course/Program"] as const;
export type Category = (typeof CATEGORIES)[number];

export const TARGETS = {
  company: "Company",
  program: "Program or training provider",
  course: "Course",
  skill: "Skill",
  cohort: "Batch",
  sector: "Sector",
  state: "State",
} as const;
export type Target = keyof typeof TARGETS;

export const PRIORITIES = ["High", "Medium", "Low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const SORTS = {
  score: "Priority score, highest first",
  score_low: "Priority score, lowest first",
  category: "Category",
  state: "State",
  sector: "Sector",
  target: "Who or what it is about",
} as const;
export type Sort = keyof typeof SORTS;

export interface Recommendation {
  id: string;
  category: Category;
  title: string;
  /** The figure and the limit that made the rule fire. */
  why: string;
  action: string;
  /** 0 to 100. */
  score: number;
  priority: Priority;
  /** Null when it covers more than one. */
  state: string | null;
  sector: string | null;
  target: { type: Target; name: string };
}
