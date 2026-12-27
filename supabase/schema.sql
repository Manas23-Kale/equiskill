-- EquiSkill: Phase 1 schema (Supabase PostgreSQL)
-- Safe to re-run: paste into Supabase Dashboard > SQL Editor and run.
-- Note: CREATE TABLE IF NOT EXISTS does not alter a table that already exists;
-- later column changes also need a statement in the "Upgrades" section.

begin;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Every `state` column below stores states.code (for example 'MH').
create table if not exists public.states (
  code   text primary key check (code ~ '^[A-Z]{2}$'),
  name   text not null unique,
  region text not null check (region in ('North', 'South', 'East', 'West', 'Central', 'North-East'))
);

create table if not exists public.companies (
  id       uuid primary key default gen_random_uuid(),
  name     text not null,
  sector   text not null,
  state    text not null references public.states (code) on update cascade,
  district text not null,
  verified boolean not null default false
);

-- company_id links an employer login to its company; null for other roles.
create table if not exists public.profiles (
  id              uuid primary key default gen_random_uuid(),
  sidh_id         text not null unique,
  role            text not null check (role in ('candidate', 'employer', 'admin')),
  full_name       text not null,
  email           text not null,
  primary_phone   text,
  secondary_phone text,
  state           text references public.states (code) on update cascade,
  district        text,
  company_id      uuid references public.companies (id) on delete set null,
  created_at      timestamptz not null default now()
);

-- min_salary / max_salary are monthly, in INR.
create table if not exists public.jobs (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  title      text not null,
  sector     text not null,
  state      text not null references public.states (code) on update cascade,
  district   text not null,
  min_salary integer check (min_salary >= 0),
  max_salary integer check (max_salary >= 0),
  status     text not null default 'open' check (status in ('open', 'closed', 'filled')),
  constraint jobs_salary_range_check check (max_salary >= min_salary)
);

-- employment_status 'not_in_labour_force' covers people still in training or in
-- further study, so they do not inflate the unemployment rate.
-- retention_months is tenure in the current job, or in the last job if unemployed.
create table if not exists public.candidate_outcomes (
  id                 uuid primary key default gen_random_uuid(),
  profile_id         uuid not null references public.profiles (id) on delete cascade,
  state              text not null references public.states (code) on update cascade,
  district           text not null,
  sector             text not null,
  training_provider  text not null,
  company_id         uuid references public.companies (id) on delete set null,
  employment_status  text not null default 'unemployed'
    check (employment_status in ('employed', 'self_employed', 'apprentice', 'unemployed', 'not_in_labour_force')),
  graduate_status    text not null default 'in_training'
    check (graduate_status in ('in_training', 'graduated', 'dropped_out')),
  monthly_salary     integer check (monthly_salary >= 0),
  retention_months   integer not null default 0 check (retention_months >= 0),
  last_feedback_date date,
  feedback_status    text not null default 'pending'
    check (feedback_status in ('pending', 'completed', 'no_response')),
  updated_at         timestamptz not null default now()
);

-- otp_code_hash holds a keyed hash (HMAC) of the 6-digit code, never the code itself.
-- attempts counts wrong guesses, so the server can lock a code after a few tries.
create table if not exists public.otp_verifications (
  id            uuid primary key default gen_random_uuid(),
  sidh_id       text not null,
  email         text not null,
  otp_code_hash text not null,
  attempts      integer not null default 0 check (attempts >= 0),
  expires_at    timestamptz not null,
  email_sent    boolean not null default false,
  whatsapp_sent boolean not null default false,
  verified      boolean not null default false,
  created_at    timestamptz not null default now()
);

-- status uses Twilio's own call status values, so webhooks can write them as is.
create table if not exists public.call_logs (
  id                   uuid primary key default gen_random_uuid(),
  candidate_outcome_id uuid not null references public.candidate_outcomes (id) on delete cascade,
  target_phone         text not null,
  contact_type         text not null check (contact_type in ('primary', 'secondary')),
  twilio_call_sid      text unique,
  status               text not null default 'queued'
    check (status in ('queued', 'initiated', 'ringing', 'in-progress', 'completed',
                      'busy', 'no-answer', 'failed', 'canceled')),
  notes                text,
  created_at           timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Upgrades for databases created with an earlier version of this file
-- (no effect on a fresh database)
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists company_id uuid references public.companies (id) on delete set null;

alter table public.otp_verifications
  add column if not exists attempts integer not null default 0 check (attempts >= 0);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'otp_verifications' and column_name = 'otp_code'
  ) then
    -- Old rows may hold unhashed codes; they are short-lived, so discard them.
    delete from public.otp_verifications;
    alter table public.otp_verifications rename column otp_code to otp_code_hash;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Indexes (dashboard filters and foreign keys)
-- ---------------------------------------------------------------------------

create index if not exists profiles_role_state_idx      on public.profiles (role, state);
create index if not exists profiles_company_id_idx     on public.profiles (company_id);
create index if not exists companies_state_sector_idx   on public.companies (state, sector);
create index if not exists jobs_company_id_idx          on public.jobs (company_id);
create index if not exists jobs_status_state_sector_idx on public.jobs (status, state, sector);
create index if not exists outcomes_profile_id_idx      on public.candidate_outcomes (profile_id);
create index if not exists outcomes_company_id_idx      on public.candidate_outcomes (company_id);
create index if not exists outcomes_state_district_idx  on public.candidate_outcomes (state, district);
create index if not exists outcomes_state_sector_idx    on public.candidate_outcomes (state, sector);
create index if not exists outcomes_employment_idx      on public.candidate_outcomes (employment_status);
create index if not exists outcomes_feedback_idx        on public.candidate_outcomes (feedback_status, last_feedback_date);
create index if not exists otp_sidh_created_idx         on public.otp_verifications (sidh_id, created_at desc);
create index if not exists call_logs_outcome_idx        on public.call_logs (candidate_outcome_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Keep candidate_outcomes.updated_at current
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists candidate_outcomes_set_updated_at on public.candidate_outcomes;
create trigger candidate_outcomes_set_updated_at
  before update on public.candidate_outcomes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access control
-- Login is a custom SIDH ID + OTP flow, not Supabase Auth, so auth.uid() is not
-- available. All personal data is therefore reachable only through server code
-- using the service role; the anon key can read public reference data only.
-- ---------------------------------------------------------------------------

alter table public.states             enable row level security;
alter table public.profiles           enable row level security;
alter table public.companies          enable row level security;
alter table public.jobs               enable row level security;
alter table public.candidate_outcomes enable row level security;
alter table public.otp_verifications  enable row level security;
alter table public.call_logs          enable row level security;

-- Explicit grants: do not rely on Supabase's default table privileges.
grant usage on schema public to anon, authenticated, service_role;

revoke all on
  public.states, public.profiles, public.companies, public.jobs,
  public.candidate_outcomes, public.otp_verifications, public.call_logs
from anon, authenticated;

grant select on public.states, public.companies, public.jobs to anon, authenticated;

grant select, insert, update, delete on
  public.states, public.profiles, public.companies, public.jobs,
  public.candidate_outcomes, public.otp_verifications, public.call_logs
to service_role;

-- The service role bypasses RLS on Supabase; these policies state the intent.
do $$
declare
  t text;
begin
  foreach t in array array[
    'states', 'profiles', 'companies', 'jobs',
    'candidate_outcomes', 'otp_verifications', 'call_logs'
  ]
  loop
    execute format('drop policy if exists service_role_all on public.%I', t);
    execute format(
      'create policy service_role_all on public.%I for all to service_role using (true) with check (true)', t);
  end loop;
end;
$$;

drop policy if exists public_read_states on public.states;
create policy public_read_states on public.states
  for select to anon, authenticated using (true);

drop policy if exists public_read_verified_companies on public.companies;
create policy public_read_verified_companies on public.companies
  for select to anon, authenticated using (verified);

drop policy if exists public_read_open_jobs on public.jobs;
create policy public_read_open_jobs on public.jobs
  for select to anon, authenticated using (
    status = 'open'
    and exists (select 1 from public.companies c where c.id = company_id and c.verified)
  );

commit;
