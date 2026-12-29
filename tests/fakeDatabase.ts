import { randomUUID } from "node:crypto";

// A small in-memory stand-in for the Supabase client: only what the login and registration routes use.

type Row = Record<string, unknown>;
interface Limit {
  key: string;
  max: number;
  seconds: number;
}

export function createFakeDatabase() {
  const tables: Record<string, Row[]> = { profiles: [], login_pins: [], otp_verifications: [], rate_limits: [], candidate_outcomes: [], candidate_profiles: [], call_logs: [] };
  let order = 0;

  const addProfile = (profile: Row, pinHash?: string) => {
    const row = { id: randomUUID(), company_id: null, primary_phone: null, phone_verified_at: null, ...profile };
    tables.profiles.push(row);
    if (pinHash) tables.login_pins.push({ profile_id: row.id, pin_hash: pinHash });
    return row;
  };

  const from = (name: string) => {
    const rows = tables[name];
    const filters: ((row: Row) => boolean)[] = [];
    let action = () => rows.filter(matches);
    let newestFirst = false;
    const matches = (row: Row) => filters.every((filter) => filter(row));
    const run = () => {
      const found = action();
      if (newestFirst) found.sort((a, b) => Number(b.order) - Number(a.order));
      return { data: found.map((row) => ({ ...row })), count: found.length, error: null };
    };
    const one = async () => ({ ...run(), data: run().data[0] ?? null });
    const add = (row: Row) => {
      const saved = { id: randomUUID(), order: order++, created_at: new Date().toISOString(), attempts: 0, verified: false, email_sent: false, sms_sent: false, purpose: "login", ...row };
      rows.push(saved);
      return [saved];
    };
    const query = {
      select: () => query,
      insert: (row: Row) => { const saved = add(row); action = () => saved; return query; },
      update: (change: Row) => { action = () => rows.filter(matches).map((row) => Object.assign(row, change)); return query; },
      upsert: (row: Row) => {
        action = () => {
          const old = rows.find((item) => item.profile_id === row.profile_id);
          return old ? [Object.assign(old, row)] : add(row);
        };
        return query;
      },
      delete: () => {
        action = () => {
          const gone = rows.filter(matches);
          tables[name].splice(0, rows.length, ...rows.filter((row) => !gone.includes(row)));
          return gone;
        };
        return query;
      },
      eq: (column: string, value: unknown) => { filters.push((row) => row[column] === value); return query; },
      in: (column: string, values: unknown[]) => { filters.push((row) => values.includes(row[column])); return query; },
      gte: () => query,
      not: (column: string, _operator: string, pattern: string) => {
        filters.push((row) => !String(row[column]).startsWith(pattern.replace("%", "")));
        return query;
      },
      order: () => { newestFirst = true; return query; },
      limit: () => query,
      single: one,
      maybeSingle: () => Object.assign(one(), { overrideTypes: one }),
      then: (resolve: (result: unknown) => unknown) => Promise.resolve(run()).then(resolve),
    };
    return query;
  };

  const rpc = async (name: string, args: { p_limits: Limit[]; p: Row; p_pin_hash: string }) => {
    if (name === "take_rate_limits") {
      const full = args.p_limits.find(({ key, max }) => tables.rate_limits.filter((row) => row.key === key).length >= max);
      if (full) return { data: full.seconds, error: null };
      tables.rate_limits.push(...args.p_limits.map(({ key }) => ({ key })));
      return { data: 0, error: null };
    }
    const sidh_id = `REG-${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
    addProfile({ ...args.p, sidh_id, registration_source: "self_registered" }, args.p_pin_hash);
    return { data: sidh_id, error: null };
  };

  return { client: { from, rpc }, tables, addProfile };
}
