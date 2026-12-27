/** Same codes as the public.states table. */
export const STATES: Record<string, string> = {
  AN: "Andaman and Nicobar Islands", AP: "Andhra Pradesh", AR: "Arunachal Pradesh", AS: "Assam",
  BR: "Bihar", CH: "Chandigarh", CG: "Chhattisgarh", DH: "Dadra and Nagar Haveli and Daman and Diu",
  DL: "Delhi", GA: "Goa", GJ: "Gujarat", HR: "Haryana", HP: "Himachal Pradesh", JK: "Jammu and Kashmir",
  JH: "Jharkhand", KA: "Karnataka", KL: "Kerala", LA: "Ladakh", LD: "Lakshadweep", MP: "Madhya Pradesh",
  MH: "Maharashtra", MN: "Manipur", ML: "Meghalaya", MZ: "Mizoram", NL: "Nagaland", OD: "Odisha",
  PY: "Puducherry", PB: "Punjab", RJ: "Rajasthan", SK: "Sikkim", TN: "Tamil Nadu", TS: "Telangana",
  TR: "Tripura", UP: "Uttar Pradesh", UK: "Uttarakhand", WB: "West Bengal",
};

/** The sectors used by scripts/seed.ts. */
export const SECTORS = [
  "Agriculture", "Automotive", "Construction", "Electronics", "Healthcare", "IT-ITeS",
  "Retail and Logistics", "Textiles and Apparel", "Tourism and Hospitality",
];

export const EMPLOYMENT_LABELS: Record<string, string> = {
  employed: "Employed",
  self_employed: "Self-employed",
  apprentice: "Apprentice",
  unemployed: "Unemployed",
  not_in_labour_force: "Not in labour force",
};

export const FEEDBACK_LABELS: Record<string, string> = {
  completed: "Completed",
  pending: "Pending",
  no_response: "No response",
};

export const GRADUATE_LABELS: Record<string, string> = {
  in_training: "In training",
  graduated: "Graduated",
  dropped_out: "Dropped out",
};

export const JOB_STATUS_LABELS: Record<string, string> = { open: "Open", closed: "Closed", filled: "Filled" };

export const LAST_UPDATED = "27/12/2026";
