-- EquiSkill Phase 5: registration, candidate profiles, consent, proof, verification,
-- skilling programs, and analytics functions.
-- Run after schema.sql and phase4_announcements.sql. Only adds; safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- New columns on existing tables (existing rows keep working unchanged)
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists registration_source text not null default 'sidh'
    check (registration_source in ('sidh', 'self_registered')),
  add column if not exists verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'verified')),
  add column if not exists phone_verified_at timestamptz;

alter table public.jobs
  add column if not exists listing_type text not null default 'job' check (listing_type in ('job', 'program')),
  add column if not exists required_skills text[] not null default '{}',
  add column if not exists description text check (char_length(description) <= 1000);

alter table public.otp_verifications
  add column if not exists sms_sent boolean not null default false;

-- Phase 4 marked programs in the title because there was no column for it.
update public.jobs
set listing_type = 'program', title = substr(title, length('Skilling Program: ') + 1)
where listing_type = 'job' and title like 'Skilling Program: %';

-- One self-registered account per phone number and role.
create unique index if not exists profiles_self_registered_phone_idx
  on public.profiles (primary_phone, role) where registration_source = 'self_registered';
create index if not exists profiles_primary_phone_idx on public.profiles (primary_phone, role);

-- ---------------------------------------------------------------------------
-- New tables
-- ---------------------------------------------------------------------------

-- Everything here is self-reported. Both sharing switches are off until the candidate turns them on.
create table if not exists public.candidate_profiles (
  profile_id           uuid primary key references public.profiles (id) on delete cascade,
  qualification        text,
  experience_years     integer check (experience_years between 0 and 60),
  summary              text check (char_length(summary) <= 1000),
  skills               text[] not null default '{}' check (cardinality(skills) <= 30),
  visible_to_employers boolean not null default false,
  share_contact        boolean not null default false,
  consent_followup     boolean not null default false,
  updated_at           timestamptz not null default now(),
  constraint contact_needs_visibility check (visible_to_employers or not share_contact)
);

-- History of every consent given or withdrawn. Rows are never updated.
create table if not exists public.consent_records (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  purpose    text not null check (purpose in ('terms', 'followup_calls', 'employer_visibility', 'share_contact')),
  granted    boolean not null,
  created_at timestamptz not null default now()
);

-- storage_path is null when only the file's name was recorded.
create table if not exists public.proof_documents (
  id                   uuid primary key default gen_random_uuid(),
  candidate_outcome_id uuid not null references public.candidate_outcomes (id) on delete cascade,
  document_type        text not null check (document_type in ('offer_letter', 'salary_slip', 'employer_certificate')),
  file_name            text not null check (char_length(file_name) between 1 and 200),
  storage_path         text,
  created_at           timestamptz not null default now()
);

create table if not exists public.outcome_verifications (
  candidate_outcome_id  uuid primary key references public.candidate_outcomes (id) on delete cascade,
  employer_confirmed_at timestamptz,
  employer_confirmed_by uuid references public.profiles (id) on delete set null,
  verified_at           timestamptz,
  verified_by           uuid references public.profiles (id) on delete set null
);

create index if not exists consent_records_profile_idx on public.consent_records (profile_id, created_at desc);
create index if not exists proof_documents_outcome_idx on public.proof_documents (candidate_outcome_id);
create index if not exists candidate_profiles_visible_idx on public.candidate_profiles (profile_id) where visible_to_employers;

-- Server only: personal data is never readable with the public key.
do $$
declare
  t text;
begin
  foreach t in array array['candidate_profiles', 'consent_records', 'proof_documents', 'outcome_verifications']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('drop policy if exists service_role_all on public.%I', t);
    execute format(
      'create policy service_role_all on public.%I for all to service_role using (true) with check (true)', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Functions (called by the server with the service role only)
-- ---------------------------------------------------------------------------

create or replace function public.lower_all(p text[])
returns text[] language sql immutable set search_path = ''
as $$ select coalesce(array_agg(distinct lower(trim(s))), '{}') from unnest(p) s where trim(s) <> '' $$;

-- Creates every row for a new account, or none of them. Returns the new login ID.
create or replace function public.register_account(p jsonb)
returns text language plpgsql set search_path = ''
as $$
declare
  v_profile uuid := gen_random_uuid();
  v_login   text := 'REG-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_role    text := p ->> 'role';
  v_company uuid;
begin
  if v_role not in ('candidate', 'employer') then
    raise exception 'role cannot self-register' using errcode = '22023';
  end if;

  -- Serialise registrations for one number, so two requests cannot both pass the check.
  perform pg_advisory_xact_lock(hashtextextended((p ->> 'primary_phone') || v_role, 0));
  if exists (select 1 from public.profiles where primary_phone = p ->> 'primary_phone' and role = v_role) then
    raise exception 'phone already registered' using errcode = '23505';
  end if;

  if v_role = 'employer' then
    insert into public.companies (name, sector, state, district, verified)
    values (p ->> 'company_name', p ->> 'sector', p ->> 'state', p ->> 'district', false)
    returning id into v_company;
  end if;

  insert into public.profiles
    (id, sidh_id, role, full_name, email, primary_phone, secondary_phone, state, district, company_id, registration_source)
  values
    (v_profile, v_login, v_role, p ->> 'full_name', p ->> 'email', p ->> 'primary_phone', p ->> 'secondary_phone',
     p ->> 'state', p ->> 'district', v_company, 'self_registered');

  insert into public.consent_records (profile_id, purpose, granted) values (v_profile, 'terms', true);

  if v_role = 'candidate' then
    insert into public.candidate_outcomes
      (profile_id, state, district, sector, training_provider, employment_status, graduate_status)
    values
      (v_profile, p ->> 'state', p ->> 'district', p ->> 'sector', p ->> 'training_provider',
       p ->> 'employment_status', p ->> 'graduate_status');

    insert into public.candidate_profiles
      (profile_id, qualification, visible_to_employers, share_contact, consent_followup)
    values
      (v_profile, p ->> 'qualification', (p ->> 'visible_to_employers')::boolean,
       (p ->> 'share_contact')::boolean, (p ->> 'consent_followup')::boolean);

    insert into public.consent_records (profile_id, purpose, granted) values
      (v_profile, 'followup_calls', (p ->> 'consent_followup')::boolean),
      (v_profile, 'employer_visibility', (p ->> 'visible_to_employers')::boolean),
      (v_profile, 'share_contact', (p ->> 'share_contact')::boolean);
  end if;
  return v_login;
end;
$$;

-- Saves a candidate's profile and records each consent that changed.
create or replace function public.save_candidate_profile(p_profile_id uuid, p jsonb)
returns void language plpgsql set search_path = ''
as $$
declare
  v_old public.candidate_profiles;
begin
  insert into public.candidate_profiles (profile_id) values (p_profile_id) on conflict do nothing;
  select * into v_old from public.candidate_profiles where profile_id = p_profile_id for update;

  update public.candidate_profiles set
    qualification        = p ->> 'qualification',
    experience_years     = (p ->> 'experience_years')::integer,
    summary              = p ->> 'summary',
    skills               = array(select jsonb_array_elements_text(p -> 'skills')),
    visible_to_employers = (p ->> 'visible_to_employers')::boolean,
    share_contact        = (p ->> 'share_contact')::boolean,
    consent_followup     = (p ->> 'consent_followup')::boolean,
    updated_at           = now()
  where profile_id = p_profile_id;

  insert into public.consent_records (profile_id, purpose, granted)
  select p_profile_id, c.purpose, c.new_value
  from (values
    ('employer_visibility', v_old.visible_to_employers, (p ->> 'visible_to_employers')::boolean),
    ('share_contact', v_old.share_contact, (p ->> 'share_contact')::boolean),
    ('followup_calls', v_old.consent_followup, (p ->> 'consent_followup')::boolean)
  ) c (purpose, old_value, new_value)
  where c.old_value is distinct from c.new_value;
end;
$$;

-- Only candidates who chose to be visible are returned, and contact details only if they
-- also chose to share them. Order: most matching skills, then name.
create or replace function public.search_candidates(
  p_skills text[], p_state text, p_sector text, p_limit integer, p_offset integer)
returns table (
  profile_id uuid, full_name text, state text, district text, sector text, employment_status text,
  qualification text, experience_years integer, summary text, skills text[], matched_skills integer,
  required_skills integer, unverified boolean, email text, primary_phone text, total bigint)
language sql stable set search_path = ''
as $$
  with wanted as (select public.lower_all(p_skills) as skills)
  select
    pr.id, pr.full_name, o.state, o.district, o.sector, o.employment_status,
    cp.qualification, cp.experience_years, cp.summary, cp.skills,
    m.matched, cardinality(w.skills),
    pr.registration_source = 'self_registered' and pr.verification_status <> 'verified',
    case when cp.share_contact then pr.email end,
    case when cp.share_contact then pr.primary_phone end,
    count(*) over ()
  from public.candidate_profiles cp
  join public.profiles pr on pr.id = cp.profile_id and pr.role = 'candidate'
  cross join wanted w
  join lateral (
    select * from public.candidate_outcomes co
    where co.profile_id = pr.id order by co.updated_at desc limit 1
  ) o on true
  cross join lateral (
    select count(*)::integer as matched from unnest(public.lower_all(cp.skills)) s where s = any (w.skills)
  ) m
  where cp.visible_to_employers
    and (p_state is null or o.state = p_state)
    and (p_sector is null or o.sector = p_sector)
    and (cardinality(w.skills) = 0 or m.matched > 0)
  order by m.matched desc, pr.full_name, pr.id
  limit p_limit offset p_offset;
$$;

-- Documents whose outcome no reviewer has verified yet, newest first.
create or replace function public.pending_proofs(p_limit integer)
returns setof public.proof_documents language sql stable set search_path = ''
as $$
  select d.* from public.proof_documents d
  where not exists (
    select 1 from public.outcome_verifications v
    where v.candidate_outcome_id = d.candidate_outcome_id and v.verified_at is not null)
  order by d.created_at desc, d.id
  limit p_limit;
$$;

create or replace function public.sector_demand()
returns table (sector text, open_jobs bigint, open_programs bigint, job_seekers bigint)
language sql stable set search_path = ''
as $$
  with listings as (
    select j.sector,
      count(*) filter (where j.listing_type = 'job') as jobs,
      count(*) filter (where j.listing_type = 'program') as programs
    from public.jobs j join public.companies c on c.id = j.company_id and c.verified
    where j.status = 'open' group by j.sector
  ), seekers as (
    select o.sector, count(*) as n from public.candidate_outcomes o
    where o.employment_status = 'unemployed' group by o.sector
  )
  select coalesce(l.sector, s.sector), coalesce(l.jobs, 0), coalesce(l.programs, 0), coalesce(s.n, 0)
  from listings l full join seekers s on s.sector = l.sector
  order by 2 desc, 1;
$$;

-- For each skill that open jobs ask for: the share of jobs asking for it, against the share of
-- candidates in that sector who list it. Sectors with under 5 candidate profiles are left out,
-- so a figure can never describe one person.
create or replace function public.skill_gaps(p_sector text)
returns table (sector text, skill text, demand_pct integer, supply_pct integer, gap integer, open_programs bigint)
language sql stable set search_path = ''
as $$
  with open_listings as (
    select j.id, j.sector, j.listing_type, j.required_skills
    from public.jobs j join public.companies c on c.id = j.company_id and c.verified
    where j.status = 'open' and cardinality(j.required_skills) > 0 and (p_sector is null or j.sector = p_sector)
  ), listing_skills as (
    select l.id, l.sector, l.listing_type, lower(trim(s)) as key, min(s) as skill
    from open_listings l, unnest(l.required_skills) s group by 1, 2, 3, 4
  ), jobs_per_sector as (
    select l.sector, count(*) as n from open_listings l where l.listing_type = 'job' group by 1
  ), people as (
    select cp.profile_id, o.sector, public.lower_all(cp.skills) as skills
    from public.candidate_profiles cp
    join lateral (
      select co.sector from public.candidate_outcomes co
      where co.profile_id = cp.profile_id order by co.updated_at desc limit 1
    ) o on true
    where cardinality(cp.skills) > 0
  ), people_per_sector as (
    select p.sector, count(*) as n from people p group by 1 having count(*) >= 5
  ), demand as (
    select ls.sector, ls.key, min(ls.skill) as skill,
      count(*) filter (where ls.listing_type = 'job') as jobs,
      count(*) filter (where ls.listing_type = 'program') as programs
    from listing_skills ls group by 1, 2
  ), figures as (
    select d.sector, d.skill, d.programs,
      round(100.0 * d.jobs / j.n)::integer as demand_pct,
      round(100.0 * (select count(*) from people p where p.sector = d.sector and d.key = any (p.skills)) / pps.n)::integer as supply_pct
    from demand d
    join jobs_per_sector j on j.sector = d.sector
    join people_per_sector pps on pps.sector = d.sector
    where d.jobs > 0
  )
  select f.sector, f.skill, f.demand_pct, f.supply_pct, f.demand_pct - f.supply_pct, f.programs
  from figures f order by 5 desc, 1, 2;
$$;

-- The funnel follows graduates only, so each step is a subset of the one before it.
create or replace function public.admin_analytics(p_state text, p_sector text)
returns jsonb language sql stable set search_path = ''
as $$
  with rows as (
    select o.id, o.state, o.graduate_status, o.retention_months,
      o.employment_status in ('employed', 'self_employed', 'apprentice') as working,
      v.verified_at, v.employer_confirmed_at,
      exists (select 1 from public.proof_documents d where d.candidate_outcome_id = o.id) as has_proof
    from public.candidate_outcomes o
    left join public.outcome_verifications v on v.candidate_outcome_id = o.id
    where (p_state is null or o.state = p_state) and (p_sector is null or o.sector = p_sector)
  ), graduates as (
    select *, working or retention_months > 0 as placed from rows where graduate_status = 'graduated'
  )
  select jsonb_build_object(
    'total', (select count(*) from rows),
    'working', (select count(*) from rows where working),
    'funnel', (select jsonb_build_object(
        'enrolled', (select count(*) from rows),
        'graduated', count(*),
        'placed', count(*) filter (where placed),
        'months_3', count(*) filter (where retention_months >= 3),
        'months_6', count(*) filter (where retention_months >= 6),
        'months_12', count(*) filter (where retention_months >= 12)) from graduates),
    'stages', (select jsonb_build_object(
        'Self-Reported', count(*) filter (where verified_at is null and employer_confirmed_at is null and not has_proof),
        'Proof Attached', count(*) filter (where verified_at is null and employer_confirmed_at is null and has_proof),
        'Employer Confirmed', count(*) filter (where verified_at is null and employer_confirmed_at is not null),
        'Verified', count(*) filter (where verified_at is not null)) from rows),
    'regions', (select coalesce(jsonb_agg(r order by r.state), '[]') from (
        select state, count(*) as graduates, count(*) filter (where placed) as placed,
          count(*) filter (where retention_months >= 3) as months_3,
          count(*) filter (where retention_months >= 6) as months_6,
          count(*) filter (where retention_months >= 12) as months_12
        from graduates group by state) r)
  );
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'lower_all(text[])', 'register_account(jsonb)', 'save_candidate_profile(uuid, jsonb)',
    'search_candidates(text[], text, text, integer, integer)', 'pending_proofs(integer)', 'sector_demand()',
    'skill_gaps(text)',
    'admin_analytics(text, text)'
  ]
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;

commit;

notify pgrst, 'reload schema';
