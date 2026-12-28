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

export const LAST_UPDATED = "28/12/2026";

/** Example skills for the illustrative readiness check. */
export const SECTOR_SKILLS: Record<string, string[]> = {
  Agriculture: ["Drip irrigation setup", "Soil and water testing", "Food safety and hygiene", "Record keeping"],
  Automotive: ["Engine and brake servicing", "Reading technical drawings", "Workshop safety", "Diagnostic tools"],
  Construction: ["Reading site plans", "Measuring and levelling", "Site safety", "Hand and power tools"],
  Electronics: ["Soldering", "Fault finding with a multimeter", "Electrical safety", "Reading circuit diagrams"],
  Healthcare: ["Patient care basics", "Infection control", "Taking vital signs", "Medical record keeping"],
  "IT-ITeS": ["Spreadsheets and documents", "Typing speed and accuracy", "Customer communication", "Basic data security"],
  "Retail and Logistics": ["Stock management", "Billing and point of sale", "Customer service", "Safe lifting and packing"],
  "Textiles and Apparel": ["Machine operation", "Quality checking", "Reading patterns", "Machine cleaning and care"],
  "Tourism and Hospitality": ["Guest communication", "Food safety and hygiene", "Booking systems", "Housekeeping standards"],
  default: ["Workplace communication", "Basic computer use", "Workplace safety", "Time management"],
};

/** Lowest to highest. */
export const QUALIFICATIONS = ["Class 10", "Class 12", "ITI", "Diploma", "Graduate", "Postgraduate"] as const;

export const COURSE_LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;

export const REGISTRATION_TYPES: Record<string, string> = {
  gstin: "GSTIN",
  cin: "CIN (company identification number)",
  udyam: "Udyam (MSME) number",
  other: "Other registration number",
};

export const COMPANY_DOCUMENTS: Record<string, string> = {
  incorporation: "Certificate of incorporation",
  gst_certificate: "GST registration certificate",
  udyam_certificate: "Udyam registration certificate",
  company_pan: "Company PAN card",
  authorisation_letter: "Letter authorising the contact person",
  other: "Other legal document",
};

export const PROOF_TYPES: Record<string, string> = {
  offer_letter: "Offer letter",
  salary_slip: "Salary slip",
  employer_certificate: "Employer certificate",
};

export type ApplicationStatus = "applied" | "in_review" | "shortlisted" | "selected" | "rejected" | "withdrawn";

export const APPLICATION_LABELS: Record<ApplicationStatus, string> = {
  applied: "Applied",
  in_review: "In review",
  shortlisted: "Shortlisted",
  selected: "Selected",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const CALL_STATUS_LABELS: Record<string, string> = {
  queued: "Queued",
  initiated: "Dialling",
  ringing: "Ringing",
  "in-progress": "In progress",
  completed: "Completed",
  busy: "Busy",
  "no-answer": "No answer",
  failed: "Failed",
  canceled: "Cancelled",
};

export const MAX_MONTHLY_PAY = 10_000_000;
export const MAX_MONTHS_IN_WORK = 600;
