-- EquiSkill Phase 8: closing jobs, job alerts, match scores, external courses, employer insights
-- and company verification. Run after phase7_applications.sql. Only adds; safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- Tables and columns
-- ---------------------------------------------------------------------------

-- Off until the candidate turns it on.
alter table public.candidate_profiles add column if not exists job_alerts boolean not null default false;

alter table public.consent_records drop constraint if exists consent_records_purpose_check;
alter table public.consent_records add constraint consent_records_purpose_check check (
  purpose in ('terms', 'followup_calls', 'employer_visibility', 'share_contact', 'share_certificates', 'job_alerts'));

-- One alert per candidate and job, ever, so reopening a job does not repeat it.
create table if not exists public.job_alerts (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  match_score integer,
  readiness   integer not null,
  read_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (job_id, profile_id)
);

-- Details only. The course itself stays on the employer's own website.
create table if not exists public.courses (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies (id) on delete cascade,
  title       text not null check (char_length(title) between 3 and 120),
  description text not null check (char_length(description) between 10 and 600),
  outcomes    text[] not null check (cardinality(outcomes) between 1 and 8),
  duration    text not null check (char_length(duration) between 2 and 40),
  skills      text[] not null check (cardinality(skills) between 1 and 30),
  sector      text not null,
  level       text not null check (level in ('Beginner', 'Intermediate', 'Advanced')),
  url         text not null check (url ~ '^https://[^/[:space:]@]+\.[^[:space:]]+$' and char_length(url) <= 500),
  status      text not null default 'open' check (status in ('open', 'closed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Kept apart from companies, which the public key can read. companies.verified stays the one
-- switch that makes a company, its jobs and its courses public.
create table if not exists public.company_verifications (
  company_id          uuid primary key references public.companies (id) on delete cascade,
  status              text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  registration_type   text check (registration_type in ('gstin', 'cin', 'udyam', 'other')),
  registration_number text check (char_length(registration_number) <= 50),
  rejection_reason    text check (char_length(rejection_reason) <= 500),
  decided_at          timestamptz,
  decided_by          uuid references public.profiles (id) on delete set null,
  updated_at          timestamptz not null default now()
);

-- from_demo: uploaded while the shared demo logins were open, after a warning on the page.
-- The shared demo reviewer can open only these.
create table if not exists public.company_documents (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies (id) on delete cascade,
  document_type text not null
    check (document_type in ('incorporation', 'gst_certificate', 'udyam_certificate', 'company_pan', 'authorisation_letter', 'other')),
  file_name     text not null check (char_length(file_name) between 1 and 200),
  storage_path  text not null,
  from_demo     boolean not null default false,
  created_at    timestamptz not null default now()
);

create index if not exists job_alerts_profile_idx on public.job_alerts (profile_id, created_at desc);
create index if not exists courses_company_idx on public.courses (company_id);
create index if not exists courses_open_idx on public.courses (sector) where status = 'open';
create index if not exists company_verifications_status_idx on public.company_verifications (status, updated_at);
create index if not exists company_documents_company_idx on public.company_documents (company_id);

-- Employers who registered before this phase and were not verified yet join the queue.
insert into public.company_verifications (company_id)
select distinct c.id from public.companies c
join public.profiles p on p.company_id = c.id and p.role = 'employer' and p.registration_source = 'self_registered'
where not c.verified
on conflict do nothing;

-- Server only: none of this is readable with the public key.
do $$
declare
  t text;
begin
  foreach t in array array['job_alerts', 'courses', 'company_verifications', 'company_documents']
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

-- An application cannot slip in while its job is being closed.
create or replace function public.require_open_job()
returns trigger language plpgsql set search_path = ''
as $$
begin
  perform 1 from public.jobs where id = new.job_id and status = 'open' for share;
  if not found then
    raise exception 'listing is not open' using errcode = 'P0002';
  end if;
  return new;
end;
$$;

drop trigger if exists job_applications_require_open_job on public.job_applications;
create trigger job_applications_require_open_job
  before insert or update of status on public.job_applications
  for each row when (new.status = 'applied') execute function public.require_open_job();

-- ---------------------------------------------------------------------------
-- Readiness and match scores: the only place either is worked out.
-- src/lib/matching.ts explains the same points on screen, so change both together.
-- ---------------------------------------------------------------------------

-- Readiness, out of 100: training 25, skills 30, qualification 10, experience 15,
-- certificates 10, proof of employment 10. p_ids null = every candidate.
create or replace function public.candidate_facts(p_ids uuid[])
returns table (
  profile_id uuid, skills text[], sector text, state text, district text,
  training_points integer, skill_points integer, qualification_points integer,
  experience_points integer, certificate_points integer, proof_points integer, readiness integer)
language sql stable set search_path = ''
as $$
  with points as (
    select pr.id, coalesce(cp.skills, '{}') as skills, o.sector,
      coalesce(o.state, pr.state) as state, coalesce(o.district, pr.district) as district,
      case o.graduate_status when 'graduated' then 25 when 'in_training' then 10 else 0 end as training,
      least(5, cardinality(coalesce(cp.skills, '{}'))) * 6 as skill,
      case when cp.qualification is null then 0 else 10 end as qualification,
      least(3, coalesce(cp.experience_years, 0)) * 5 as experience,
      case when exists (select 1 from public.candidate_certificates c where c.profile_id = pr.id) then 10 else 0 end as certificate,
      case
        when exists (select 1 from public.outcome_verifications v where v.candidate_outcome_id = o.id and v.verified_at is not null) then 10
        when exists (select 1 from public.proof_documents d where d.candidate_outcome_id = o.id) then 5
        else 0
      end as proof
    from public.profiles pr
    left join public.candidate_profiles cp on cp.profile_id = pr.id
    left join lateral (
      select * from public.candidate_outcomes co
      where co.profile_id = pr.id order by co.updated_at desc limit 1
    ) o on true
    where pr.role = 'candidate' and (p_ids is null or pr.id = any (p_ids))
  )
  select p.id, p.skills, p.sector, p.state, p.district, p.training, p.skill, p.qualification, p.experience,
    p.certificate, p.proof, p.training + p.skill + p.qualification + p.experience + p.certificate + p.proof
  from points p;
$$;

-- Match, out of 100: skills 70, same sector 10, same state 5, same district 5, readiness 10.
-- The score is null when the job lists no skills, because there is nothing to compare.
create or replace function public.job_match(
  p_required text[], p_job_sector text, p_job_state text, p_job_district text,
  p_skills text[], p_sector text, p_state text, p_district text, p_readiness integer)
returns table (score integer, matched text[], missing text[])
language sql immutable set search_path = ''
as $$
  with owned as (select public.lower_all(p_skills) as skills),
  wanted as (
    select min(trim(s)) as skill, lower(trim(s)) = any (o.skills) as has
    from unnest(p_required) s cross join owned o where trim(s) <> '' group by lower(trim(s)), o.skills
  )
  select
    case when count(*) > 0 then (
      round(70.0 * count(*) filter (where w.has) / count(*))
      + case when p_job_sector = p_sector then 10 else 0 end
      + case when p_job_state = p_state then 5 else 0 end
      + case when p_job_state = p_state and lower(trim(p_job_district)) = lower(trim(p_district)) then 5 else 0 end
      + round(p_readiness / 10.0))::integer end,
    coalesce(array_agg(w.skill order by w.skill) filter (where w.has), '{}'),
    coalesce(array_agg(w.skill order by w.skill) filter (where not w.has), '{}')
  from wanted w;
$$;

-- ---------------------------------------------------------------------------
-- Job alerts and listings
-- ---------------------------------------------------------------------------

-- Alerts candidates who asked for alerts, have readiness of 40 or more, and either match at 50%
-- or more with at least one skill, or share the sector of a job that lists no skills.
create or replace function public.alert_candidates(p_job_id uuid)
returns integer language plpgsql set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.job_alerts (job_id, profile_id, match_score, readiness)
  select j.id, f.profile_id, m.score, f.readiness
  from public.jobs j
  join public.companies c on c.id = j.company_id and c.verified
  cross join public.candidate_facts(array(select cp.profile_id from public.candidate_profiles cp where cp.job_alerts)) f
  cross join lateral public.job_match(
    j.required_skills, j.sector, j.state, j.district, f.skills, f.sector, f.state, f.district, f.readiness) m
  where j.id = p_job_id and j.status = 'open' and j.listing_type = 'job' and f.readiness >= 40
    and ((m.score >= 50 and cardinality(m.matched) > 0) or (m.score is null and f.sector = j.sector))
    and not exists (
      select 1 from public.job_applications a
      where a.job_id = j.id and a.profile_id = f.profile_id and a.status <> 'withdrawn')
  on conflict (job_id, profile_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ES001 = the company is not verified. The lock keeps that true until the listing is saved.
create or replace function public.require_verified_company(p_company_id uuid)
returns void language plpgsql set search_path = ''
as $$
begin
  perform 1 from public.companies where id = p_company_id and verified for share;
  if not found then
    raise exception 'company is not verified' using errcode = 'ES001';
  end if;
end;
$$;

create or replace function public.publish_listing(p_company_id uuid, p jsonb)
returns table (id uuid, alerted integer) language plpgsql set search_path = ''
as $$
#variable_conflict use_column
declare
  v_id uuid;
begin
  perform public.require_verified_company(p_company_id);
  insert into public.jobs
    (company_id, listing_type, title, required_skills, description, sector, state, district, min_salary, max_salary, status)
  values
    (p_company_id, p ->> 'listing_type', p ->> 'title', array(select jsonb_array_elements_text(p -> 'required_skills')),
     p ->> 'description', p ->> 'sector', p ->> 'state', p ->> 'district',
     (p ->> 'min_salary')::integer, (p ->> 'max_salary')::integer, 'open')
  returning jobs.id into v_id;
  return query select v_id, public.alert_candidates(v_id);
end;
$$;

-- Opens or closes one of this company's own listings. Applications are not touched.
-- Returns how many candidates were alerted, or null when the listing is not found.
create or replace function public.set_listing_status(p_id uuid, p_company_id uuid, p_status text)
returns integer language plpgsql set search_path = ''
as $$
declare
  v_old text;
begin
  if p_status not in ('open', 'closed') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  if p_status = 'open' then perform public.require_verified_company(p_company_id); end if;
  select status into v_old from public.jobs where id = p_id and company_id = p_company_id for update;
  if v_old is null then return null; end if;
  if v_old = p_status then return 0; end if;
  update public.jobs set status = p_status where id = p_id;
  return case when p_status = 'open' then public.alert_candidates(p_id) else 0 end;
end;
$$;

-- Open jobs from verified companies that suit one candidate, best first.
create or replace function public.candidate_job_matches(p_profile_id uuid, p_limit integer)
returns table (job_id uuid, score integer, matched text[], missing text[])
language sql stable set search_path = ''
as $$
  select j.id, m.score, m.matched, m.missing
  from public.candidate_facts(array[p_profile_id]) f
  cross join public.jobs j
  join public.companies c on c.id = j.company_id and c.verified
  cross join lateral public.job_match(
    j.required_skills, j.sector, j.state, j.district, f.skills, f.sector, f.state, f.district, f.readiness) m
  where j.status = 'open' and j.listing_type = 'job' and cardinality(m.matched) > 0
    and not exists (
      select 1 from public.job_applications a
      where a.job_id = j.id and a.profile_id = p_profile_id and a.status <> 'withdrawn')
  order by m.score desc, j.title, j.id
  limit p_limit;
$$;

-- Match and readiness for people who applied to this company.
create or replace function public.applicant_matches(p_company_id uuid)
returns table (application_id uuid, score integer, matched text[], missing text[], readiness integer)
language sql stable set search_path = ''
as $$
  with mine as (
    select a.id, a.profile_id, j.required_skills, j.sector, j.state, j.district
    from public.job_applications a join public.jobs j on j.id = a.job_id
    where j.company_id = p_company_id and a.status <> 'withdrawn'
  )
  select x.id, m.score, m.matched, m.missing, f.readiness
  from mine x
  join public.candidate_facts(array(select profile_id from mine)) f on f.profile_id = x.profile_id
  cross join lateral public.job_match(
    x.required_skills, x.sector, x.state, x.district, f.skills, f.sector, f.state, f.district, f.readiness) m;
$$;

-- Replaces search_candidates for employers. Only candidates who chose to be visible are returned,
-- and contact details only if they also chose to share them. With p_job_id, everyone is compared
-- with that job; otherwise with whichever of the company's open jobs suits them best.
create or replace function public.search_matches(
  p_company_id uuid, p_job_id uuid, p_skill text, p_state text, p_sector text, p_limit integer, p_offset integer)
returns table (
  profile_id uuid, full_name text, state text, district text, sector text, employment_status text,
  qualification text, experience_years integer, summary text, skills text[], unverified boolean,
  email text, primary_phone text, readiness integer, job_title text, score integer, matched text[], missing text[],
  total bigint)
language sql stable set search_path = ''
as $$
  with targets as (
    select * from public.jobs j
    where j.company_id = p_company_id and cardinality(j.required_skills) > 0
      and case when p_job_id is null then j.status = 'open' and j.listing_type = 'job' else j.id = p_job_id end
  )
  select pr.id, pr.full_name, f.state, f.district, f.sector, o.employment_status,
    cp.qualification, cp.experience_years, cp.summary, cp.skills,
    pr.registration_source = 'self_registered' and pr.verification_status <> 'verified',
    case when cp.share_contact then pr.email end,
    case when cp.share_contact then pr.primary_phone end,
    f.readiness, best.title, best.score, coalesce(best.matched, '{}'), coalesce(best.missing, '{}'),
    count(*) over ()
  from public.candidate_facts(array(select v.profile_id from public.candidate_profiles v where v.visible_to_employers)) f
  join public.profiles pr on pr.id = f.profile_id
  join public.candidate_profiles cp on cp.profile_id = f.profile_id
  join lateral (
    select co.employment_status from public.candidate_outcomes co
    where co.profile_id = f.profile_id order by co.updated_at desc limit 1
  ) o on true
  left join lateral (
    select t.title, m.score, m.matched, m.missing from targets t
    cross join lateral public.job_match(
      t.required_skills, t.sector, t.state, t.district, f.skills, f.sector, f.state, f.district, f.readiness) m
    order by m.score desc, t.title, t.id limit 1
  ) best on true
  where (p_state is null or f.state = p_state)
    and (p_sector is null or f.sector = p_sector)
    and (p_skill is null or lower(trim(p_skill)) = any (public.lower_all(f.skills)))
    and (p_job_id is null or cardinality(best.matched) > 0)
  order by best.score desc nulls last, pr.full_name, pr.id
  limit p_limit offset p_offset;
$$;

-- ---------------------------------------------------------------------------
-- Employer reports
-- ---------------------------------------------------------------------------

-- Totals only. Skills of the workforce, and of candidates in a sector, are left out when fewer
-- than 5 people have saved skills, so one person's profile is not given away.
create or replace function public.employer_insights(p_company_id uuid)
returns jsonb language sql stable set search_path = ''
as $$
  with staff as (
    select distinct o.profile_id from public.candidate_outcomes o
    where o.company_id = p_company_id and o.employment_status in ('employed', 'apprentice')
  ), staff_skills as (
    select cp.profile_id, cp.skills from public.candidate_profiles cp
    join staff s on s.profile_id = cp.profile_id where cardinality(cp.skills) > 0
  ), workforce as (
    select min(trim(s)) as skill, count(distinct k.profile_id) as people
    from staff_skills k, unnest(k.skills) s group by lower(trim(s))
  ), open_jobs as (
    select id, sector, required_skills from public.jobs
    where company_id = p_company_id and status = 'open' and listing_type = 'job' and cardinality(required_skills) > 0
  ), needs as (
    select lower(trim(s)) as key, min(trim(s)) as skill, count(distinct j.id) as jobs, array_agg(distinct j.sector) as sectors
    from open_jobs j, unnest(j.required_skills) s group by 1
  ), people as (
    select f.profile_id, f.sector, public.lower_all(f.skills) as skills
    from public.candidate_facts(null) f where cardinality(f.skills) > 0
  )
  select jsonb_build_object(
    'staff', (select count(*) from staff),
    'staff_with_skills', (select count(*) from staff_skills),
    'workforce', case when (select count(*) from staff_skills) >= 5
      then (select jsonb_agg(w order by w.people desc, w.skill) from workforce w) end,
    'open_jobs', (select count(*) from open_jobs),
    'needs', (select coalesce(jsonb_agg(jsonb_build_object(
        'skill', n.skill, 'jobs', n.jobs, 'people', s.people,
        'having', case when s.people >= 5 then s.having end) order by n.jobs desc, n.skill), '[]')
      from needs n cross join lateral (
        select count(*) as people, count(*) filter (where n.key = any (p.skills)) as having
        from people p where p.sector = any (n.sectors)) s),
    'applications', (select coalesce(jsonb_object_agg(x.status, x.n), '{}') from (
        select a.status, count(*) as n from public.job_applications a
        join public.jobs j on j.id = a.job_id and j.company_id = p_company_id
        where a.status <> 'withdrawn' group by a.status) x)
  );
$$;

-- ---------------------------------------------------------------------------
-- Consent
-- ---------------------------------------------------------------------------

create or replace function public.save_candidate_choices(p_profile_id uuid, p jsonb)
returns void language plpgsql set search_path = ''
as $$
declare
  v_new boolean := (p ->> 'job_alerts')::boolean;
  v_old boolean;
begin
  perform public.save_candidate_details(p_profile_id, p);
  select job_alerts into v_old from public.candidate_profiles where profile_id = p_profile_id for update;
  if v_old is distinct from v_new then
    update public.candidate_profiles set job_alerts = v_new where profile_id = p_profile_id;
    insert into public.consent_records (profile_id, purpose, granted) values (p_profile_id, 'job_alerts', v_new);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Company registration and review
-- ---------------------------------------------------------------------------

create or replace function public.register_employer(p jsonb, p_pin_hash text)
returns text language plpgsql set search_path = ''
as $$
declare
  v_login text := public.register_with_pin(p, p_pin_hash);
begin
  insert into public.company_verifications (company_id, registration_type, registration_number)
  select company_id, p ->> 'registration_type', p ->> 'registration_number' from public.profiles where sidh_id = v_login;
  return v_login;
end;
$$;

-- Locks the review row for a change by the employer. ES002 = already verified, so details are fixed.
create or replace function public.lock_unverified_company(p_company_id uuid)
returns void language plpgsql set search_path = ''
as $$
begin
  insert into public.company_verifications (company_id) values (p_company_id) on conflict do nothing;
  perform 1 from public.company_verifications where company_id = p_company_id for update;
  if exists (select 1 from public.companies where id = p_company_id and verified) then
    raise exception 'company is already verified' using errcode = 'ES002';
  end if;
end;
$$;

-- Saves corrected details and sends the company back to the queue.
create or replace function public.submit_company(p_company_id uuid, p jsonb)
returns void language plpgsql set search_path = ''
as $$
begin
  perform public.lock_unverified_company(p_company_id);
  update public.companies set name = p ->> 'name', sector = p ->> 'sector', state = p ->> 'state', district = p ->> 'district'
  where id = p_company_id;
  update public.company_verifications set status = 'pending', registration_type = p ->> 'registration_type',
    registration_number = p ->> 'registration_number', updated_at = clock_timestamp()
  where company_id = p_company_id;
end;
$$;

-- ES003 = the company already has 10 documents.
create or replace function public.add_company_document(
  p_company_id uuid, p_type text, p_file_name text, p_path text, p_from_demo boolean)
returns void language plpgsql set search_path = ''
as $$
begin
  perform public.lock_unverified_company(p_company_id);
  if (select count(*) from public.company_documents where company_id = p_company_id) >= 10 then
    raise exception 'too many documents' using errcode = 'ES003';
  end if;
  insert into public.company_documents (company_id, document_type, file_name, storage_path, from_demo)
  values (p_company_id, p_type, p_file_name, p_path, p_from_demo);
  update public.company_verifications set updated_at = clock_timestamp() where company_id = p_company_id;
end;
$$;

-- Returns the path of the file to delete, or null when there is no such document.
create or replace function public.remove_company_document(p_company_id uuid, p_id uuid)
returns text language plpgsql set search_path = ''
as $$
declare
  v_path text;
begin
  perform public.lock_unverified_company(p_company_id);
  delete from public.company_documents where id = p_id and company_id = p_company_id returning storage_path into v_path;
  if v_path is not null then
    update public.company_verifications set updated_at = clock_timestamp() where company_id = p_company_id;
  end if;
  return v_path;
end;
$$;

-- p_seen is the updated_at the reviewer was looking at, so a swapped document cannot be approved unseen.
-- p_demo_reviewer limits the shared demo reviewer to files uploaded in demo mode.
-- Returns 'done', 'not_pending', 'changed', 'incomplete' or 'not_allowed'.
create or replace function public.review_company(
  p_company_id uuid, p_reviewer uuid, p_approve boolean, p_reason text, p_seen timestamptz, p_demo_reviewer boolean)
returns text language plpgsql set search_path = ''
as $$
declare
  v_row  public.company_verifications;
  v_docs integer;
begin
  select * into v_row from public.company_verifications where company_id = p_company_id for update;
  if v_row.company_id is null or v_row.status <> 'pending' then return 'not_pending'; end if;
  if v_row.updated_at is distinct from p_seen then return 'changed'; end if;
  if p_demo_reviewer and exists (
    select 1 from public.company_documents where company_id = p_company_id and not from_demo) then return 'not_allowed'; end if;

  select count(*) into v_docs from public.company_documents where company_id = p_company_id;
  if p_approve and (v_docs = 0 or v_row.registration_number is null) then return 'incomplete'; end if;

  update public.company_verifications set
    status = case when p_approve then 'verified' else 'rejected' end,
    rejection_reason = case when p_approve then null else p_reason end,
    decided_at = now(), decided_by = p_reviewer, updated_at = clock_timestamp()
  where company_id = p_company_id;
  update public.companies set verified = p_approve where id = p_company_id;
  if p_approve then
    update public.profiles set verification_status = 'verified'
    where company_id = p_company_id and role = 'employer' and registration_source = 'self_registered';
    -- Listings made before this phase become public now.
    perform public.alert_candidates(j.id) from public.jobs j where j.company_id = p_company_id and j.status = 'open';
  end if;
  return 'done';
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'require_open_job()', 'candidate_facts(uuid[])',
    'job_match(text[], text, text, text, text[], text, text, text, integer)',
    'alert_candidates(uuid)', 'require_verified_company(uuid)', 'publish_listing(uuid, jsonb)',
    'set_listing_status(uuid, uuid, text)', 'candidate_job_matches(uuid, integer)', 'applicant_matches(uuid)',
    'search_matches(uuid, uuid, text, text, text, integer, integer)', 'employer_insights(uuid)',
    'save_candidate_choices(uuid, jsonb)', 'register_employer(jsonb, text)', 'lock_unverified_company(uuid)',
    'submit_company(uuid, jsonb)', 'add_company_document(uuid, text, text, text, boolean)',
    'remove_company_document(uuid, uuid)', 'review_company(uuid, uuid, boolean, text, timestamptz, boolean)'
  ]
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;

commit;

notify pgrst, 'reload schema';
