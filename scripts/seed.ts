/**
 * EquiSkill demo data seed.
 *
 *   node scripts/seed.ts        (Node 22.18+; no extra packages needed)
 *
 * Run supabase/schema.sql first. Safe to re-run: every row has a fixed ID and
 * existing rows are skipped, so real signups and later edits are never touched.
 * Only the three demo logins are refreshed, from SEED_DEMO_EMAIL / SEED_DEMO_PHONE.
 *
 * All people, companies and training centres are fictional. Seeded phones start
 * with +91 0 (never a valid Indian number) and emails use example.com, so the
 * follow-up call and OTP features cannot reach a stranger. Seeded SIDH IDs start
 * with "DEMO-", which separates them from real signups.
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------

// All 28 states and 8 union territories, so real signups from anywhere are valid.
const STATES: [code: string, name: string, region: string][] = [
  ["AP", "Andhra Pradesh", "South"],
  ["AR", "Arunachal Pradesh", "North-East"],
  ["AS", "Assam", "North-East"],
  ["BR", "Bihar", "East"],
  ["CG", "Chhattisgarh", "Central"],
  ["GA", "Goa", "West"],
  ["GJ", "Gujarat", "West"],
  ["HR", "Haryana", "North"],
  ["HP", "Himachal Pradesh", "North"],
  ["JH", "Jharkhand", "East"],
  ["KA", "Karnataka", "South"],
  ["KL", "Kerala", "South"],
  ["MP", "Madhya Pradesh", "Central"],
  ["MH", "Maharashtra", "West"],
  ["MN", "Manipur", "North-East"],
  ["ML", "Meghalaya", "North-East"],
  ["MZ", "Mizoram", "North-East"],
  ["NL", "Nagaland", "North-East"],
  ["OD", "Odisha", "East"],
  ["PB", "Punjab", "North"],
  ["RJ", "Rajasthan", "North"],
  ["SK", "Sikkim", "North-East"],
  ["TN", "Tamil Nadu", "South"],
  ["TS", "Telangana", "South"],
  ["TR", "Tripura", "North-East"],
  ["UP", "Uttar Pradesh", "North"],
  ["UK", "Uttarakhand", "North"],
  ["WB", "West Bengal", "East"],
  ["AN", "Andaman and Nicobar Islands", "South"],
  ["CH", "Chandigarh", "North"],
  ["DH", "Dadra and Nagar Haveli and Daman and Diu", "West"],
  ["DL", "Delhi", "North"],
  ["JK", "Jammu and Kashmir", "North"],
  ["LA", "Ladakh", "North"],
  ["LD", "Lakshadweep", "South"],
  ["PY", "Puducherry", "South"],
];

// Monthly pay in INR for entry-level roles, before the state wage factor.
const SECTORS = {
  "IT-ITeS": { pay: [18000, 38000], roles: ["Junior Software Developer", "Data Entry Operator", "Technical Support Executive"], company: "Infotech" },
  Healthcare: { pay: [14000, 26000], roles: ["General Duty Assistant", "Phlebotomist", "Pharmacy Assistant"], company: "Healthcare" },
  Automotive: { pay: [15000, 28000], roles: ["Automotive Service Technician", "CNC Operator", "Assembly Line Operator"], company: "Auto Components" },
  Construction: { pay: [13000, 24000], roles: ["Assistant Electrician", "Mason", "Site Supervisor"], company: "Infra Projects" },
  "Textiles and Apparel": { pay: [11000, 19000], roles: ["Sewing Machine Operator", "Quality Checker", "Loom Operator"], company: "Textiles" },
  "Retail and Logistics": { pay: [12500, 22000], roles: ["Retail Sales Associate", "Warehouse Associate", "Delivery Associate"], company: "Retail and Logistics" },
  "Tourism and Hospitality": { pay: [12000, 23000], roles: ["Front Office Associate", "Commis Chef", "Housekeeping Attendant"], company: "Hospitality" },
  Agriculture: { pay: [10500, 18000], roles: ["Micro Irrigation Technician", "Dairy Farm Supervisor", "Food Processing Operator"], company: "Agro Foods" },
  Electronics: { pay: [14000, 25000], roles: ["Mobile Assembly Technician", "Solar PV Installer", "Field Technician"], company: "Electronics" },
} satisfies Record<string, { pay: [number, number]; roles: string[]; company: string }>;

type Sector = keyof typeof SECTORS;

interface StateConfig {
  code: string;
  candidates: number; // 100-200 per state
  wage: number; // multiplier on sector pay
  placement: number; // share of graduates in paid work
  districts: string[];
  sectors: Sector[]; // most common first
  firstNames: string[];
  lastNames: string[];
}

const STATE_CONFIGS: StateConfig[] = [
  {
    code: "MH", candidates: 190, wage: 1.15, placement: 0.72,
    districts: ["Pune", "Nagpur", "Nashik", "Thane", "Kolhapur", "Solapur"],
    sectors: ["Automotive", "IT-ITeS", "Retail and Logistics", "Healthcare", "Textiles and Apparel"],
    firstNames: ["Aarti", "Sachin", "Snehal", "Rohan", "Pooja", "Ganesh", "Vaishali", "Akshay", "Rutuja", "Nilesh", "Ashwini", "Swapnil"],
    lastNames: ["Patil", "Jadhav", "Shinde", "Kulkarni", "Pawar", "Deshmukh", "Gaikwad", "More", "Kamble", "Bhosale"],
  },
  {
    code: "KA", candidates: 165, wage: 1.18, placement: 0.74,
    districts: ["Bengaluru Urban", "Mysuru", "Belagavi", "Dakshina Kannada", "Dharwad", "Kalaburagi"],
    sectors: ["IT-ITeS", "Electronics", "Healthcare", "Textiles and Apparel", "Tourism and Hospitality"],
    firstNames: ["Manjunath", "Kavya", "Darshan", "Shwetha", "Kiran", "Chaitra", "Naveen", "Pallavi", "Basavaraj", "Ramya", "Sunil", "Asha"],
    lastNames: ["Gowda", "Hegde", "Shetty", "Patil", "Naik", "Rao", "Hiremath", "Kulkarni", "Bhat", "Murthy"],
  },
  {
    code: "TN", candidates: 175, wage: 1.1, placement: 0.73,
    districts: ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tiruppur"],
    sectors: ["Automotive", "Textiles and Apparel", "Electronics", "IT-ITeS", "Healthcare"],
    firstNames: ["Karthik", "Priya", "Murugan", "Divya", "Senthil", "Lakshmi", "Vignesh", "Kavitha", "Arun", "Revathi", "Prakash", "Nithya"],
    lastNames: ["Subramanian", "Rajendran", "Selvam", "Krishnan", "Murugesan", "Palanisamy", "Sundaram", "Arumugam", "Natarajan", "Velu"],
  },
  {
    code: "UP", candidates: 200, wage: 0.9, placement: 0.56,
    districts: ["Lucknow", "Kanpur Nagar", "Varanasi", "Prayagraj", "Agra", "Gautam Buddha Nagar"],
    sectors: ["Construction", "Retail and Logistics", "Electronics", "Textiles and Apparel", "Agriculture"],
    firstNames: ["Amit", "Neha", "Mohammad", "Shabana", "Rahul", "Anjali", "Vikas", "Sunita", "Ankit", "Jyoti", "Imran", "Preeti"],
    lastNames: ["Yadav", "Singh", "Mishra", "Khan", "Verma", "Gupta", "Ansari", "Tiwari", "Maurya", "Srivastava"],
  },
  {
    code: "GJ", candidates: 150, wage: 1.08, placement: 0.71,
    districts: ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Kachchh"],
    sectors: ["Textiles and Apparel", "Automotive", "Retail and Logistics", "Construction", "Agriculture"],
    firstNames: ["Jignesh", "Hetal", "Bhavesh", "Komal", "Mehul", "Nisha", "Hardik", "Krupa", "Chirag", "Dipti", "Parth", "Urvashi"],
    lastNames: ["Patel", "Shah", "Solanki", "Parmar", "Chauhan", "Desai", "Rathod", "Makwana", "Joshi", "Vaghela"],
  },
  {
    code: "RJ", candidates: 140, wage: 0.93, placement: 0.6,
    districts: ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner"],
    sectors: ["Tourism and Hospitality", "Construction", "Textiles and Apparel", "Electronics", "Agriculture"],
    firstNames: ["Mahendra", "Kiran", "Suresh", "Mamta", "Dinesh", "Rekha", "Lokesh", "Pinky", "Hemant", "Santosh", "Bhawna", "Mukesh"],
    lastNames: ["Meena", "Sharma", "Choudhary", "Rathore", "Saini", "Gurjar", "Jangid", "Shekhawat", "Kumawat", "Bishnoi"],
  },
  {
    code: "WB", candidates: 145, wage: 0.95, placement: 0.61,
    districts: ["Kolkata", "Howrah", "Hooghly", "Darjeeling", "Murshidabad", "Paschim Bardhaman"],
    sectors: ["Retail and Logistics", "Healthcare", "Construction", "IT-ITeS", "Tourism and Hospitality"],
    firstNames: ["Sourav", "Moumita", "Subhajit", "Rima", "Abhijit", "Sharmistha", "Rakibul", "Tanushree", "Debasish", "Payel", "Arnab", "Nasrin"],
    lastNames: ["Das", "Mondal", "Ghosh", "Banerjee", "Sarkar", "Sheikh", "Roy", "Pal", "Biswas", "Chatterjee"],
  },
  {
    code: "BR", candidates: 160, wage: 0.85, placement: 0.5,
    districts: ["Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga", "Purnia"],
    sectors: ["Construction", "Agriculture", "Retail and Logistics", "Healthcare", "Electronics"],
    firstNames: ["Rajesh", "Khushboo", "Manish", "Soni", "Pankaj", "Nitu", "Chandan", "Rani", "Aftab", "Ruby", "Gautam", "Shalini"],
    lastNames: ["Kumar", "Kumari", "Paswan", "Yadav", "Jha", "Sinha", "Alam", "Sah", "Thakur", "Manjhi"],
  },
];

const COMPANY_PREFIXES = ["Navodaya", "Suryoday", "Pragati", "Aarambh", "Udyam", "Samarth", "Vistara", "Dhruva", "Nirmaan", "Akshaya"];
const PROVIDER_NAMES = ["Kaushal Vikas Kendra", "Rural Skill Training Centre", "Yuva Rozgar Academy", "Udaan Skill Institute"];

// ---------------------------------------------------------------------------
// Deterministic helpers
// ---------------------------------------------------------------------------

/** Same key, same UUID: this is what makes re-runs idempotent. */
function stableId(key: string): string {
  const h = createHash("sha256").update(`equiskill-seed:${key}`).digest("hex");
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Seeded PRNG (mulberry32), one per state so states stay independent. */
function createRandom(key: string) {
  let s = createHash("sha256").update(key).digest().readUInt32LE(0);
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    int,
    chance: (p: number) => next() < p,
    pick: <T>(items: readonly T[]): T => items[int(0, items.length - 1)],
    /** Favours earlier items. */
    pickSkewed: <T>(items: readonly T[]): T => items[Math.floor(next() ** 1.5 * items.length)],
  };
}

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** +91 followed by 0: not a valid Indian national number, so it cannot connect. */
const placeholderPhone = (n: number) => `+910${String(n).padStart(9, "0")}`;

// ---------------------------------------------------------------------------
// Row generation
// ---------------------------------------------------------------------------

type Row = Record<string, string | number | boolean | null>;
interface Company extends Row {
  id: string;
  sector: Sector;
  district: string;
}

function buildState(config: StateConfig, stateIndex: number) {
  const { code } = config;
  const rnd = createRandom(`equiskill:${code}`);
  const companies: Company[] = [];
  const jobs: Row[] = [];
  const profiles: Row[] = [];
  const outcomes: Row[] = [];

  config.sectors.forEach((sector, sectorIndex) => {
    const { pay, roles, company } = SECTORS[sector];
    for (let c = 0; c < 3; c++) {
      const prefix = COMPANY_PREFIXES[(stateIndex * 3 + sectorIndex * 3 + c) % COMPANY_PREFIXES.length];
      const row: Company = {
        id: stableId(`company:${code}:${sector}:${c}`),
        name: `${prefix} ${company} Pvt Ltd`,
        sector,
        state: code,
        district: rnd.pick(config.districts),
        verified: rnd.chance(0.85),
      };
      companies.push(row);

      for (let j = 0; j < 2; j++) {
        const min = roundTo(pay[0] * config.wage * (1 + rnd.int(0, 25) / 100), 500);
        jobs.push({
          id: stableId(`job:${code}:${sector}:${c}:${j}`),
          company_id: row.id,
          title: roles[(c + j) % roles.length],
          sector,
          state: code,
          district: row.district,
          min_salary: min,
          max_salary: roundTo(min * (1 + rnd.int(15, 45) / 100), 500),
          status: rnd.chance(0.7) ? "open" : rnd.pick(["closed", "filled"]),
        });
      }
    }
  });

  for (let i = 1; i <= config.candidates; i++) {
    const firstName = rnd.pick(config.firstNames);
    const lastName = rnd.pick(config.lastNames);
    const district = rnd.pick(config.districts);
    const sector = rnd.pickSkewed(config.sectors);
    const profileId = stableId(`profile:${code}:${i}`);
    const serial = String(i).padStart(5, "0");
    const phoneBase = (stateIndex + 1) * 1_000_000 + i * 10;

    const graduateStatus = rnd.chance(0.82) ? "graduated" : rnd.chance(0.6) ? "in_training" : "dropped_out";
    // Courses last about 3 months, so time in work cannot exceed enrolment age minus 3.
    const monthsEnrolled = graduateStatus === "in_training" ? rnd.int(0, 2) : rnd.int(5, 30);
    const enrolledDaysAgo = monthsEnrolled * 30 + rnd.int(1, 25);
    const maxTenure = Math.max(0, monthsEnrolled - 3);

    let employment = "unemployed";
    if (graduateStatus === "in_training") {
      employment = "not_in_labour_force";
    } else if (rnd.chance(graduateStatus === "graduated" ? config.placement : config.placement * 0.5)) {
      employment = rnd.chance(0.72) ? "employed" : rnd.chance(0.55) ? "self_employed" : "apprentice";
    } else if (rnd.chance(0.15)) {
      employment = "not_in_labour_force"; // further study
    }

    let salary: number | null = null;
    let retention = 0;
    let companyId: string | null = null;
    if (employment === "employed" || employment === "apprentice" || employment === "self_employed") {
      retention = rnd.int(1, maxTenure);
      const [low, high] = SECTORS[sector].pay;
      const growth = 1 + retention * 0.004;
      const kind = employment === "apprentice" ? 0.65 : employment === "self_employed" ? 0.9 : 1;
      salary = roundTo(rnd.int(low, high) * config.wage * growth * kind, 100);
      if (employment !== "self_employed") {
        companyId = rnd.pick(companies.filter((c) => c.sector === sector)).id;
      }
    } else if (employment === "unemployed" && rnd.chance(0.35)) {
      retention = rnd.int(1, Math.min(8, maxTenure)); // placed earlier, since left
    }

    // Follow-ups only begin once training has ended.
    let feedbackStatus = "pending";
    let feedbackDaysAgo: number | null = null;
    if (graduateStatus !== "in_training" && rnd.chance(0.75)) {
      feedbackStatus = rnd.chance(0.75) ? "completed" : "no_response";
      feedbackDaysAgo = rnd.int(1, Math.min(180, enrolledDaysAgo - 90));
    }

    profiles.push({
      id: profileId,
      sidh_id: `DEMO-${code}-${serial}`,
      role: "candidate",
      full_name: `${firstName} ${lastName}`,
      email: `${firstName}.${lastName}.${code}${serial}@example.com`.toLowerCase(),
      primary_phone: placeholderPhone(phoneBase),
      secondary_phone: rnd.chance(0.8) ? placeholderPhone(phoneBase + 1) : null,
      state: code,
      district,
      created_at: daysAgo(enrolledDaysAgo).toISOString(),
    });
    outcomes.push({
      id: stableId(`outcome:${code}:${i}`),
      profile_id: profileId,
      state: code,
      district,
      sector,
      training_provider: `${rnd.pick(PROVIDER_NAMES)}, ${district}`,
      company_id: companyId,
      employment_status: employment,
      graduate_status: graduateStatus,
      monthly_salary: salary,
      retention_months: retention,
      last_feedback_date: feedbackDaysAgo === null ? null : daysAgo(feedbackDaysAgo).toISOString().slice(0, 10),
      feedback_status: feedbackStatus,
      updated_at: daysAgo(feedbackDaysAgo ?? enrolledDaysAgo).toISOString(),
    });
  }

  return { companies, jobs, profiles, outcomes };
}

/** One login per portal, reachable through the optional SEED_DEMO_* variables. */
function buildDemoLogins(employerCompanyId: string) {
  const email = process.env.SEED_DEMO_EMAIL?.trim();
  const phone = process.env.SEED_DEMO_PHONE?.trim();
  if (phone && !/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new Error("SEED_DEMO_PHONE must be in E.164 format, for example +91 followed by 10 digits, no spaces.");
  }
  const logins = [
    { role: "candidate", name: "Demo Candidate" },
    { role: "employer", name: "Demo Employer" },
    { role: "admin", name: "Demo Reviewer" },
  ];
  const profiles: Row[] = logins.map(({ role, name }, i) => ({
    id: stableId(`login:${role}`),
    sidh_id: `DEMO-${role.toUpperCase()}`,
    role,
    full_name: name,
    email: email || `demo.${role}@example.com`,
    primary_phone: phone || placeholderPhone(i * 10 + 1),
    secondary_phone: phone || placeholderPhone(i * 10 + 2),
    state: "MH",
    district: "Pune",
    company_id: role === "employer" ? employerCompanyId : null,
  }));
  const outcome: Row = {
    id: stableId("login-outcome"),
    profile_id: stableId("login:candidate"),
    state: "MH",
    district: "Pune",
    sector: "IT-ITeS",
    training_provider: `${PROVIDER_NAMES[0]}, Pune`,
    employment_status: "unemployed",
    graduate_status: "graduated",
  };
  return { profiles, outcome };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is missing. Set it in .env.local (see .env.example).`);
  return value;
}

async function main() {
  const envFile = fileURLToPath(new URL("../.env.local", import.meta.url));
  if (existsSync(envFile)) process.loadEnvFile(envFile);

  const supabase = createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function insertMissing(table: string, rows: Row[], key = "id") {
    let inserted = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const { data, error } = await supabase
        .from(table)
        .upsert(rows.slice(i, i + 500), { onConflict: key, ignoreDuplicates: true })
        .select(key);
      if (error) throw new Error(`${table}: ${error.message} (has supabase/schema.sql been run?)`);
      inserted += data.length;
    }
    console.log(`${table.padEnd(20)} ${inserted} inserted, ${rows.length - inserted} already present`);
  }

  const states = STATE_CONFIGS.map(buildState);
  const employerCompany = states[0].companies.find((c) => c.verified);
  if (!employerCompany) throw new Error("No verified company was generated for the demo employer.");
  const demo = buildDemoLogins(employerCompany.id);

  // Order follows the foreign keys.
  await insertMissing("states", STATES.map(([code, name, region]) => ({ code, name, region })), "code");
  await insertMissing("companies", states.flatMap((s) => s.companies));
  await insertMissing("jobs", states.flatMap((s) => s.jobs));
  await insertMissing("profiles", states.flatMap((s) => s.profiles));

  const { error } = await supabase.from("profiles").upsert(demo.profiles, { onConflict: "id" });
  if (error) throw new Error(`demo logins: ${error.message}`);

  await insertMissing("candidate_outcomes", states.flatMap((s) => s.outcomes));
  // Separate call: in a mixed batch, columns this row omits would become NULL, not their defaults.
  await insertMissing("candidate_outcomes", [demo.outcome]);

  console.log("\nCandidates per state: " + STATE_CONFIGS.map((s) => `${s.code} ${s.candidates}`).join(", "));
  console.log("Demo logins: " + demo.profiles.map((p) => p.sidh_id).join(", "));
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
