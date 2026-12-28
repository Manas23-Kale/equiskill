-- EquiSkill Phase 9: analytics, recommendations and PDF reports for reviewers.
-- Run after phase8_employer.sql. Only adds; safe to re-run.
--
-- The report_ functions return plain counts to the server. src/lib/reports/privacy.ts hides
-- every group of fewer than 5 people before anything is sent to a browser or put in a PDF.

begin;

-- ---------------------------------------------------------------------------
-- Facts that were not recorded before
-- ---------------------------------------------------------------------------

-- Null for jobs that existed before this file: when they opened is not known, so it is not guessed.
alter table public.jobs
  add column if not exists opened_at timestamptz,
  add column if not exists closed_at timestamptz;
alter table public.jobs alter column opened_at set default now();

create or replace function public.set_job_closed_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status = 'open' then
    new.closed_at := null;
  elsif old.status = 'open' then
    new.closed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists jobs_set_closed_at on public.jobs;
create trigger jobs_set_closed_at
  before update of status on public.jobs
  for each row when (old.status is distinct from new.status) execute function public.set_job_closed_at();

-- A candidate opening an employer's course link: at most one row per person, course and day.
create table if not exists public.course_opens (
  course_id  uuid not null references public.courses (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  opened_on  date not null default (now() at time zone 'Asia/Kolkata')::date,
  primary key (course_id, profile_id, opened_on)
);

-- The first readiness score on record for each candidate, to compare with the score today.
create table if not exists public.readiness_baselines (
  profile_id      uuid primary key references public.profiles (id) on delete cascade,
  readiness       integer not null,
  graduate_status text not null,
  recorded_at     timestamptz not null default now()
);

create index if not exists course_opens_profile_idx on public.course_opens (profile_id);
create index if not exists profiles_role_created_idx on public.profiles (role, created_at);

do $$
declare
  t text;
begin
  foreach t in array array['course_opens', 'readiness_baselines']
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

create or replace function public.record_readiness_baseline()
returns trigger language plpgsql set search_path = ''
as $$
begin
  insert into public.readiness_baselines (profile_id, readiness, graduate_status)
  select f.profile_id, f.readiness, new.graduate_status from public.candidate_facts(array[new.profile_id]) f
  on conflict (profile_id) do nothing;
  return null;
end;
$$;

-- Runs at the end of the transaction, when the rest of a new registration has been saved too.
drop trigger if exists candidate_outcomes_readiness_baseline on public.candidate_outcomes;
create constraint trigger candidate_outcomes_readiness_baseline
  after insert on public.candidate_outcomes
  deferrable initially deferred
  for each row execute function public.record_readiness_baseline();

-- For people already registered, the first score on record is the one they have now.
insert into public.readiness_baselines (profile_id, readiness, graduate_status)
select f.profile_id, f.readiness, o.graduate_status
from public.candidate_facts(null) f
join lateral (
  select co.graduate_status from public.candidate_outcomes co
  where co.profile_id = f.profile_id order by co.updated_at desc limit 1
) o on true
on conflict (profile_id) do nothing;

-- Ignores courses that are closed or whose company is not verified.
create or replace function public.record_course_open(p_course_id uuid, p_profile_id uuid)
returns void language sql set search_path = ''
as $$
  insert into public.course_opens (course_id, profile_id)
  select c.id, p_profile_id from public.courses c join public.companies co on co.id = c.company_id and co.verified
  where c.id = p_course_id and c.status = 'open'
  on conflict do nothing;
$$;

-- ---------------------------------------------------------------------------
-- The filter engine. f may hold: state, sector, company (id), from and to (dates, Indian time),
-- provider (training provider's name), program (id of a skilling program), course (id).
-- Every report function reads its rows through the three functions below.
-- ---------------------------------------------------------------------------

create or replace function public.in_period(p_time timestamptz, f jsonb)
returns boolean language sql stable set search_path = ''
as $$
  select (not f ? 'from' or (p_time at time zone 'Asia/Kolkata')::date >= (f ->> 'from')::date)
    and (not f ? 'to' or (p_time at time zone 'Asia/Kolkata')::date <= (f ->> 'to')::date);
$$;

-- Skills taught by the chosen program or course, in lower case. Null when neither is chosen.
create or replace function public.taught_skills(f jsonb)
returns text[] language sql stable set search_path = ''
as $$
  select case when f ? 'program' or f ? 'course' then public.lower_all(coalesce(
    (select required_skills from public.jobs where id = (f ->> 'program')::uuid),
    (select skills from public.courses where id = (f ->> 'course')::uuid), '{}')) end;
$$;

-- One row per candidate, from their latest outcome. Dates apply to when their record began.
-- A program means people selected for it. A course means people who opened it, or who added a
-- certificate with its exact title. "placed" counts graduates who have worked since.
create or replace function public.report_people(f jsonb)
returns table (
  profile_id uuid, outcome_id uuid, state text, sector text, provider text, company_id uuid, enrolled date,
  training text, employment text, working boolean, placed boolean, months integer, salary integer, skills text[])
language sql stable set search_path = ''
as $$
  select pr.id, o.id, o.state, o.sector, trim(o.training_provider), o.company_id,
    (pr.created_at at time zone 'Asia/Kolkata')::date, o.graduate_status, o.employment_status,
    w.working, o.graduate_status = 'graduated' and (w.working or o.retention_months > 0),
    o.retention_months, o.monthly_salary, public.lower_all(coalesce(cp.skills, '{}'))
  from public.profiles pr
  join lateral (
    select * from public.candidate_outcomes co
    where co.profile_id = pr.id order by co.updated_at desc limit 1
  ) o on true
  cross join lateral (select o.employment_status in ('employed', 'self_employed', 'apprentice') as working) w
  left join public.candidate_profiles cp on cp.profile_id = pr.id
  where pr.role = 'candidate'
    and (not f ? 'state' or o.state = f ->> 'state')
    and (not f ? 'sector' or o.sector = f ->> 'sector')
    and (not f ? 'provider' or trim(o.training_provider) = f ->> 'provider')
    and (not f ? 'company' or o.company_id = (f ->> 'company')::uuid)
    and public.in_period(pr.created_at, f)
    and (not f ? 'program' or exists (
      select 1 from public.job_applications a
      where a.job_id = (f ->> 'program')::uuid and a.profile_id = pr.id and a.status = 'selected'))
    and (not f ? 'course'
      or exists (select 1 from public.course_opens x where x.course_id = (f ->> 'course')::uuid and x.profile_id = pr.id)
      or exists (
        select 1 from public.candidate_certificates cc join public.courses c on lower(trim(c.title)) = lower(trim(cc.title))
        where c.id = (f ->> 'course')::uuid and cc.profile_id = pr.id));
$$;

-- Jobs (not programs) of verified companies. "active" means open now or, when dates are chosen,
-- open at any time between them. A program or course limits this to jobs asking for a skill it teaches.
create or replace function public.report_jobs(f jsonb)
returns table (
  id uuid, company_id uuid, state text, sector text, skills text[], status text,
  opened_at timestamptz, closed_at timestamptz, active boolean)
language sql stable set search_path = ''
as $$
  with taught as (select public.taught_skills(f) as skills)
  select j.id, j.company_id, j.state, j.sector, public.lower_all(j.required_skills), j.status, j.opened_at, j.closed_at,
    case when f ?| array['from', 'to'] then
      (not f ? 'to' or j.opened_at is null or (j.opened_at at time zone 'Asia/Kolkata')::date <= (f ->> 'to')::date)
      and (j.status = 'open' or (j.closed_at is not null
        and (not f ? 'from' or (j.closed_at at time zone 'Asia/Kolkata')::date >= (f ->> 'from')::date)))
    else j.status = 'open' end
  from public.jobs j
  join public.companies c on c.id = j.company_id and c.verified
  cross join taught t
  where j.listing_type = 'job'
    and (not f ? 'state' or j.state = f ->> 'state')
    and (not f ? 'sector' or j.sector = f ->> 'sector')
    and (not f ? 'company' or j.company_id = (f ->> 'company')::uuid)
    and (t.skills is null or public.lower_all(j.required_skills) && t.skills);
$$;

-- Applications for jobs. State, sector and company are the job's; dates are when the person applied.
-- Someone who withdrew and applied again is timed from the second application.
create or replace function public.report_applications(f jsonb)
returns table (
  id uuid, profile_id uuid, company_id uuid, state text, sector text, status text,
  applied_at timestamptz, reviewed boolean, shortlisted boolean, selected_at timestamptz)
language sql stable set search_path = ''
as $$
  select a.id, a.profile_id, j.company_id, j.state, j.sector, a.status, s.applied_at,
    a.status in ('in_review', 'shortlisted', 'selected', 'rejected') or coalesce(e.reviewed, false),
    a.status in ('shortlisted', 'selected') or coalesce(e.shortlisted, false),
    case when a.status = 'selected' then e.selected_at end
  from public.job_applications a
  join public.report_jobs(f - array['from', 'to', 'program', 'course']) j on j.id = a.job_id
  cross join lateral (
    select coalesce(max(v.created_at), a.created_at) as applied_at
    from public.application_events v where v.application_id = a.id and v.status = 'applied'
  ) s
  left join lateral (
    select bool_or(v.status in ('in_review', 'shortlisted', 'selected', 'rejected')) as reviewed,
      bool_or(v.status in ('shortlisted', 'selected')) as shortlisted,
      min(v.created_at) filter (where v.status = 'selected') as selected_at
    from public.application_events v where v.application_id = a.id and v.created_at >= s.applied_at
  ) e on true
  where public.in_period(s.applied_at, f)
    and (not f ?| array['provider', 'program', 'course'] or a.profile_id in (
      select p.profile_id from public.report_people(f - array['state', 'sector', 'company', 'from', 'to']) p));
$$;

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------

-- Training and work results for each group. p_by: all, cohort, provider, company, sector or state.
-- reached_N: every placed graduate with N months in work so far.
-- kept_N and left_N: those who reached N months, and those who stopped before, counting only people
-- whose record began at least N + 6 months ago (time to train, find work and reach N). Without that
-- limit a recent group would show only the people who left. People still working towards N are in neither.
create or replace function public.report_groups(f jsonb, p_by text)
returns jsonb language sql stable set search_path = ''
as $$
  with people as (
    select p.*, (current_date - p.enrolled) / 30.4 as age, v.verified_at is not null as is_verified, v.employer_confirmed_at is not null as is_confirmed,
      exists (select 1 from public.proof_documents d where d.candidate_outcome_id = p.outcome_id) as has_proof,
      case p_by when 'all' then 'all' when 'cohort' then to_char(p.enrolled, 'YYYY-MM') when 'provider' then p.provider
        when 'company' then p.company_id::text when 'sector' then p.sector when 'state' then p.state end as k
    from public.report_people(f) p
    left join public.outcome_verifications v on v.candidate_outcome_id = p.outcome_id
  ), totals as (
  select p.k as key, coalesce(max(c.name), p.k) as label,
    case when count(distinct p.state) = 1 then min(p.state) end as state,
    case when count(distinct p.sector) = 1 then min(p.sector) end as sector,
    count(*) as learners,
    count(*) filter (where p.training = 'graduated') as completed,
    count(*) filter (where p.training = 'dropped_out') as dropped,
    count(*) filter (where p.placed) as placed,
    count(*) filter (where p.working) as working,
    count(*) filter (where p.placed and p.months >= 3) as reached_3,
    count(*) filter (where p.placed and p.age >= 9 and p.months >= 3) as kept_3,
    count(*) filter (where p.placed and p.age >= 9 and p.months < 3 and not p.working) as left_3,
    count(*) filter (where p.placed and p.months >= 6) as reached_6,
    count(*) filter (where p.placed and p.age >= 12 and p.months >= 6) as kept_6,
    count(*) filter (where p.placed and p.age >= 12 and p.months < 6 and not p.working) as left_6,
    count(*) filter (where p.placed and p.months >= 12) as reached_12,
    count(*) filter (where p.placed and p.age >= 18 and p.months >= 12) as kept_12,
    count(*) filter (where p.placed and p.age >= 18 and p.months < 12 and not p.working) as left_12,
    count(*) filter (where p.placed and p.is_verified) as verified,
    count(*) filter (where p.placed and not p.is_verified and p.is_confirmed) as confirmed,
    count(*) filter (where p.placed and not p.is_verified and not p.is_confirmed and p.has_proof) as proof
  from people p
  left join public.companies c on p_by = 'company' and c.id = p.company_id
  where p.k is not null
  group by p.k
  )
  select coalesce(jsonb_agg(t order by t.key), '[]') from totals t;
$$;

-- First score on record against today's. "finished" is people who were in training at the first
-- score and have graduated since, which is the only group that shows a before and an after.
create or replace function public.report_readiness(f jsonb)
returns jsonb language sql stable set search_path = ''
as $$
  with people as (select * from public.report_people(f)),
  scores as (
    select p.sector, b.readiness as before, x.readiness as after,
      b.graduate_status = 'in_training' and p.training = 'graduated' as finished
    from people p
    join public.readiness_baselines b on b.profile_id = p.profile_id
    join public.candidate_facts(array(select profile_id from people)) x on x.profile_id = p.profile_id
  ), totals as (
    select s.sector, count(*) as people, round(avg(s.before), 1) as before, round(avg(s.after), 1) as after,
      count(*) filter (where s.finished) as finished,
      round(avg(s.before) filter (where s.finished), 1) as finished_before,
      round(avg(s.after) filter (where s.finished), 1) as finished_after
    from scores s group by grouping sets ((), (s.sector)) having count(*) > 0
  )
  select coalesce(jsonb_agg(t order by t.sector nulls first), '[]') from totals t;
$$;

-- Employers' courses, and skilling programs listed on this site. Interest is opening the link, or
-- applying for a program. Learners opened it (for a program, were selected) or added its certificate.
-- State and training provider narrow the people; company and sector are the course's own.
create or replace function public.report_courses(f jsonb)
returns jsonb language sql stable set search_path = ''
as $$
  with offers as (
    select 'course' as kind, c.id, c.title, c.company_id, co.name as company, c.sector, c.status, public.lower_all(c.skills) as skills
    from public.courses c join public.companies co on co.id = c.company_id and co.verified
    where not f ? 'program' and (not f ? 'course' or c.id = (f ->> 'course')::uuid)
      and (not f ? 'company' or c.company_id = (f ->> 'company')::uuid) and (not f ? 'sector' or c.sector = f ->> 'sector')
    union all
    select 'program', j.id, j.title, j.company_id, co.name, j.sector, case j.status when 'open' then 'open' else 'closed' end,
      public.lower_all(j.required_skills)
    from public.jobs j join public.companies co on co.id = j.company_id and co.verified
    where j.listing_type = 'program' and not f ? 'course' and (not f ? 'program' or j.id = (f ->> 'program')::uuid)
      and (not f ? 'company' or j.company_id = (f ->> 'company')::uuid) and (not f ? 'sector' or j.sector = f ->> 'sector')
  ), people as (
    select p.profile_id, p.working from public.report_people(f - array['from', 'to', 'company', 'sector', 'program', 'course']) p
  ), links as (
    select o.id, x.profile_id, true as interest, true as learner, false as certificate
    from offers o join public.course_opens x on x.course_id = o.id
    where o.kind = 'course' and (not f ? 'from' or x.opened_on >= (f ->> 'from')::date) and (not f ? 'to' or x.opened_on <= (f ->> 'to')::date)
    union all
    select o.id, a.profile_id, true, a.status = 'selected', false
    from offers o join public.job_applications a on a.job_id = o.id
    where o.kind = 'program' and a.status <> 'withdrawn' and public.in_period(a.created_at, f)
    union all
    select o.id, cc.profile_id, false, true, true
    from offers o join public.candidate_certificates cc on lower(trim(cc.title)) = lower(trim(o.title))
    where public.in_period(cc.created_at, f)
  ), seen as (
    select l.id, l.profile_id, bool_or(l.interest) as interest, bool_or(l.learner) as learner, bool_or(l.certificate) as certificate, p.working
    from links l join people p on p.profile_id = l.profile_id group by l.id, l.profile_id, p.working
  ), demand as (
    select j.id, j.sector, j.skills from public.report_jobs(f - array['company', 'program', 'course']) j
    where j.active and cardinality(j.skills) > 0
  ), by_offer as (
    select o.kind, o.id, o.title, o.company, o.sector, o.status, o.skills,
      s.interested, s.learners, s.certificates, s.working, d.jobs_total, d.jobs_matching
    from offers o
    cross join lateral (
      select count(*) filter (where s.interest) as interested, count(*) filter (where s.learner) as learners,
        count(*) filter (where s.certificate) as certificates, count(*) filter (where s.learner and s.working) as working
      from seen s where s.id = o.id) s
    cross join lateral (
      select count(*) as jobs_total, count(*) filter (where d.skills && o.skills) as jobs_matching
      from demand d where d.sector = o.sector) d
  ), by_company as (
    select o.company_id, o.company, count(distinct o.id) as offers,
      count(distinct s.profile_id) filter (where s.interest) as interested,
      count(distinct s.profile_id) filter (where s.learner) as learners,
      count(distinct (s.id, s.profile_id)) filter (where s.certificate) as certificates,
      count(distinct s.profile_id) filter (where s.learner and s.working) as working
    from offers o left join seen s on s.id = o.id group by o.company_id, o.company
  )
  select jsonb_build_object(
    'interested', (select count(distinct profile_id) from seen where interest),
    'learners', (select count(distinct profile_id) from seen where learner),
    'working', (select count(distinct profile_id) from seen where learner and working),
    'certificates', (select count(*) from seen where certificate),
    'offers', (select coalesce(jsonb_agg(o order by o.interested desc, o.title, o.id), '[]') from by_offer o),
    'providers', (select coalesce(jsonb_agg(c order by c.interested desc, c.company, c.company_id), '[]') from by_company c));
$$;

-- For every skill that active jobs ask for, in each sector and in each state and sector: how many
-- jobs ask for it, and how many candidates have it. A company, program or course narrows the jobs only,
-- and candidates are everyone registered by the end of the dates chosen.
-- certified: people whose certificate names the skill, or is for a course here that teaches it.
create or replace function public.report_skills(f jsonb)
returns jsonb language sql stable set search_path = ''
as $$
  with wanted as (
    select j.id, j.state, j.sector, j.skills from public.report_jobs(f) j where j.active and cardinality(j.skills) > 0
  ), people as (
    select p.profile_id, p.state, p.sector, p.skills from public.report_people(f - array['company', 'program', 'course', 'from']) p
    where cardinality(p.skills) > 0
  ), job_totals as (
    select w.state, w.sector, count(*) as n from wanted w group by grouping sets ((w.sector), (w.state, w.sector))
  ), people_totals as (
    select p.state, p.sector, count(*) as n from people p group by grouping sets ((p.sector), (p.state, p.sector))
  ), asked as (
    select w.state, w.sector, s as key, count(*) as n from wanted w, unnest(w.skills) s
    group by grouping sets ((w.sector, s), (w.state, w.sector, s))
  ), names as (
    select lower(trim(s)) as key, min(trim(s)) as skill from public.jobs j, unnest(j.required_skills) s group by 1
  ), holders as (
    select p.state, p.sector, s as key, count(*) as n from people p, unnest(p.skills) s
    group by grouping sets ((p.sector, s), (p.state, p.sector, s))
  ), papers as (
    select distinct p.profile_id, p.state, p.sector, lower(trim(cc.title)) as title
    from people p join public.candidate_certificates cc on cc.profile_id = p.profile_id
  ), proven as (
    select x.profile_id, x.state, x.sector, k.key from papers x
    join (select distinct key from asked) k on position(k.key in x.title) > 0
    union
    select x.profile_id, x.state, x.sector, s from papers x
    join public.courses c on lower(trim(c.title)) = x.title, unnest(public.lower_all(c.skills)) s
  ), proven_totals as (
    select p.state, p.sector, p.key, count(*) as n from proven p group by grouping sets ((p.sector, p.key), (p.state, p.sector, p.key))
  )
  select coalesce(jsonb_agg(jsonb_build_object('state', a.state, 'sector', a.sector, 'skill', n.skill,
    'jobs_asking', a.n, 'jobs_total', jt.n, 'people_with', coalesce(h.n, 0), 'certified', coalesce(pt.n, 0),
    'people_total', coalesce(t.n, 0)) order by a.state nulls first, a.sector, n.skill), '[]')
  from asked a
  join names n on n.key = a.key
  join job_totals jt on jt.sector = a.sector and jt.state is not distinct from a.state
  left join people_totals t on t.sector = a.sector and t.state is not distinct from a.state
  left join holders h on h.sector = a.sector and h.state is not distinct from a.state and h.key = a.key
  left join proven_totals pt on pt.sector = a.sector and pt.state is not distinct from a.state and pt.key = a.key;
$$;

-- Hiring figures. Job seekers are unemployed candidates; company, provider, program and course do
-- not narrow them, because a job seeker has no employer. They registered by the end of the dates chosen.
create or replace function public.report_employment(f jsonb)
returns jsonb language sql stable set search_path = ''
as $$
  with jobs as (select * from public.report_jobs(f)),
  apps as (select a.*, extract(epoch from a.selected_at - a.applied_at) / 86400 as days from public.report_applications(f) a),
  seekers as (
    select p.state, p.sector, count(*) as n from public.report_people(f - array['company', 'provider', 'program', 'course', 'from']) p
    where p.employment = 'unemployed' group by 1, 2
  ), openings as (
    select j.state, j.sector, count(*) as n from jobs j where j.active group by 1, 2
  ), by_sector as (
    select a.sector, count(*) as applied, count(*) filter (where a.reviewed) as reviewed,
      count(*) filter (where a.shortlisted) as shortlisted, count(*) filter (where a.status = 'selected') as hired,
      count(a.days) as timed, percentile_cont(0.5) within group (order by a.days) as median_days
    from apps a group by a.sector
  ), by_company as (
    select a.company_id, c.name, c.state, c.sector, count(*) as applied, count(*) filter (where a.status = 'applied') as waiting,
      count(*) filter (where a.status = 'selected') as hired, count(a.days) as timed,
      percentile_cont(0.5) within group (order by a.days) as median_days
    from apps a join public.companies c on c.id = a.company_id group by a.company_id, c.name, c.state, c.sector
  ), months as (
    select to_char(t.at at time zone 'Asia/Kolkata', 'YYYY-MM') as month,
      count(*) filter (where t.kind = 'posted') as posted, count(*) filter (where t.kind = 'applied') as applied,
      count(*) filter (where t.kind = 'hired') as hired
    from (
      select 'posted' as kind, j.opened_at as at from jobs j where j.opened_at is not null and public.in_period(j.opened_at, f)
      union all select 'applied', a.applied_at from apps a
      union all select 'hired', a.selected_at from apps a where a.selected_at is not null) t
    group by 1
  )
  select jsonb_build_object(
    'open', (select count(*) from jobs where active),
    'closed', (select count(*) from jobs where status <> 'open' and case when f ?| array['from', 'to'] then closed_at is not null and public.in_period(closed_at, f) else true end),
    'undated', (select count(*) from jobs where opened_at is null),
    'applied', (select count(*) from apps),
    'reviewed', (select count(*) from apps where reviewed),
    'shortlisted', (select count(*) from apps where shortlisted),
    'hired', (select count(*) from apps where status = 'selected'),
    'withdrawn', (select count(*) from apps where status = 'withdrawn'),
    'timed', (select count(days) from apps),
    'average_days', (select avg(days) from apps),
    'median_days', (select percentile_cont(0.5) within group (order by days) from apps),
    'months', (select coalesce(jsonb_agg(m order by m.month), '[]') from months m),
    'cells', (select coalesce(jsonb_agg(jsonb_build_object('state', state, 'sector', sector,
        'open_jobs', coalesce(o.n, 0), 'seekers', coalesce(s.n, 0)) order by state, sector), '[]')
      from openings o full join seekers s using (state, sector)),
    'sectors', (select coalesce(jsonb_agg(b order by b.applied desc, b.sector), '[]') from by_sector b),
    'companies', (select coalesce(jsonb_agg(b order by b.applied desc, b.name, b.company_id), '[]') from by_company b));
$$;

-- Pay, and why people are not in work. The reasons are worked out from records, not stated by the person.
create or replace function public.report_outcomes(f jsonb)
returns jsonb language sql stable set search_path = ''
as $$
  with people as (select * from public.report_people(f)),
  paid as (select sector, salary from people where working and salary is not null),
  idle as (
    select case
        when p.training = 'in_training' then 'in_training'
        when p.training = 'dropped_out' then 'dropped_out'
        when p.months > 0 then 'left_work'
        when p.employment = 'not_in_labour_force' then 'not_looking'
        when cardinality(p.skills) = 0 then 'no_skills'
        when not exists (select 1 from public.job_applications a join public.jobs j on j.id = a.job_id and j.listing_type = 'job'
          where a.profile_id = p.profile_id) then 'not_applied'
        else 'not_selected' end as reason
    from people p where not p.working
  )
  select jsonb_build_object(
    'reasons', (select coalesce(jsonb_object_agg(r.reason, r.n), '{}') from (select reason, count(*) as n from idle group by 1) r),
    'bands', (select coalesce(jsonb_object_agg(b.band, b.n), '{}') from (
        select least(6, greatest(1, salary / 5000)) as band, count(*) as n from paid group by 1) b),
    'pay', (select coalesce(jsonb_agg(jsonb_build_object('sector', x.sector, 'people', x.n, 'low', x.q[1], 'middle', x.q[2], 'high', x.q[3])
        order by x.sector nulls first), '[]') from (
        select sector, count(*) as n, percentile_cont(array[0.25, 0.5, 0.75]) within group (order by salary) as q
        from paid group by grouping sets ((), (sector)) having count(*) > 0) x));
$$;

-- Choices for the filter form. Training providers are free text that people typed, so a name is
-- listed only when at least 5 people gave it.
create or replace function public.report_options()
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'companies', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'state', c.state) order by c.name, c.state, c.id), '[]')
      from public.companies c where c.verified),
    'providers', (select coalesce(jsonb_agg(p.provider order by p.provider), '[]') from (
        select provider from public.report_people('{}') group by provider having count(*) >= 5) p),
    'programs', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'name', j.title, 'company', c.name) order by j.title, j.id), '[]')
      from public.jobs j join public.companies c on c.id = j.company_id and c.verified where j.listing_type = 'program'),
    'courses', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'name', j.title, 'company', c.name) order by j.title, j.id), '[]')
      from public.courses j join public.companies c on c.id = j.company_id and c.verified),
    'first_year', (select extract(year from min(created_at) at time zone 'Asia/Kolkata')::integer from public.profiles where role = 'candidate'));
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'set_job_closed_at()', 'record_readiness_baseline()', 'record_course_open(uuid, uuid)', 'in_period(timestamptz, jsonb)',
    'taught_skills(jsonb)', 'report_people(jsonb)', 'report_jobs(jsonb)', 'report_applications(jsonb)', 'report_groups(jsonb, text)',
    'report_readiness(jsonb)', 'report_courses(jsonb)', 'report_skills(jsonb)', 'report_employment(jsonb)',
    'report_outcomes(jsonb)', 'report_options()'
  ]
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;

commit;

notify pgrst, 'reload schema';
