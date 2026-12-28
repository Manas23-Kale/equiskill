// Shared by the server and the page, so it must stay free of server code.

export const REPORT_TYPES = {
  outcomes: "Employed Outcome Report",
  skills: "Skill Gap Report",
  courses: "Course Performance Report",
  program: "Program Impact Report",
  executive: "Executive Summary",
} as const;
export type ReportType = keyof typeof REPORT_TYPES;
