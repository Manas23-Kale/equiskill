-- EquiSkill Phase 9 SAMPLE DATA (optional). Run after phase9_analytics.sql and phase5_demo_data.sql.
-- Safe to re-run. Gives the seeded DEMO- candidates and companies invented courses, course opens,
-- certificates, applications, job dates and first readiness scores, so every report has something
-- to show. Real records are never touched:
--   * people:    only SIDH IDs like DEMO-MH-00001 (not the three demo logins)
--   * companies: only IDs made by scripts/seed.ts (UUID version 5; the database makes version 4)
-- supabase/cutover_remove_demo_data.sql removes it together with those people and companies.

begin;

-- A fixed number from 0 to 99 for any text, so every run gives the same data.
create or replace function pg_temp.pick(t text) returns integer language sql immutable
as $$ select (('x' || substr(md5(t), 1, 7))::bit(28)::integer) % 100 $$;

create temporary table demo_people on commit drop as
select p.id as profile_id, p.sidh_id, p.created_at, o.id as outcome_id, o.state, o.sector, o.employment_status, o.graduate_status, o.retention_months
from public.profiles p join public.candidate_outcomes o on o.profile_id = p.id
where p.sidh_id ~ '^DEMO-[A-Z]{2}-[0-9]{5}$';

-- Sample jobs opened 20 to 400 days ago. Closed ones closed within 120 days of that.
update public.jobs j set
  opened_at = now() - make_interval(days => 20 + pg_temp.pick('o' || j.id::text) * 4 - pg_temp.pick('p' || j.id::text) / 6),
  closed_at = case when j.status <> 'open' then
    now() - make_interval(days => greatest(1, pg_temp.pick('o' || j.id::text) * 4 - 40 - pg_temp.pick('c' || j.id::text) / 2)) end
where substr(j.company_id::text, 15, 1) = '5' and substr(j.id::text, 15, 1) = '5' and j.opened_at is null;

-- People who were placed and have left keep the company they left, chosen from their state and sector.
update public.candidate_outcomes o set company_id = c.id
from demo_people d
join lateral (
  select id from public.companies c where c.state = d.state and c.sector = d.sector and substr(c.id::text, 15, 1) = '5'
  order by md5(c.id::text || d.sidh_id) limit 1
) c on true
where o.id = d.outcome_id and o.company_id is null and d.employment_status = 'unemployed' and d.retention_months > 0;

-- One sample course for two skills in each sector, from two different sample companies.
insert into public.courses (id, company_id, title, description, outcomes, duration, skills, sector, level, url, created_at)
select md5('equiskill-demo-course:' || k.skill || k.sector)::uuid, c.id, k.skill || ' (online course)',
  'Sample course for demonstration.', array['Practise ' || lower(k.skill), 'Take a short test'],
  (array['2 weeks', '4 weeks', '6 weeks'])[1 + pg_temp.pick(k.skill) % 3], array[k.skill], k.sector, 'Beginner',
  'https://example.com/courses/' || trim(both '-' from regexp_replace(lower(k.skill), '[^a-z0-9]+', '-', 'g')), now() - interval '200 days'
from (
  select x.sector, x.skill, row_number() over (partition by x.sector order by md5(x.skill)) as n
  from (select distinct j.sector, s as skill from public.jobs j, unnest(j.required_skills) s
        where substr(j.id::text, 15, 1) = '5' and substr(j.company_id::text, 15, 1) = '5') x
) k
join lateral (
  select id from (
    select co.id, row_number() over (order by co.id) as n from public.companies co
    where co.sector = k.sector and co.verified and substr(co.id::text, 15, 1) = '5') r
  where r.n = k.n
) c on true
where k.n <= 2
on conflict (id) do nothing;

create temporary table demo_courses on commit drop as
select c.id, c.title, c.sector, co.name as company from public.courses c join public.companies co on co.id = c.company_id
where c.description = 'Sample course for demonstration.' and substr(c.company_id::text, 15, 1) = '5';

insert into public.course_opens (course_id, profile_id, opened_on)
select c.id, d.profile_id, current_date - (5 + pg_temp.pick('w' || c.id::text || d.sidh_id) * 18 / 10)
from demo_courses c join demo_people d on d.sector = c.sector
where pg_temp.pick('v' || c.id::text || d.sidh_id) < 12 + pg_temp.pick(c.title) / 5
on conflict do nothing;

insert into public.candidate_certificates (id, profile_id, title, issuer, issued_on, created_at)
select md5('equiskill-demo-certificate:' || c.id::text || d.sidh_id)::uuid, d.profile_id, c.title, c.company,
  x.opened_on + 28, least(now(), x.opened_on + interval '30 days')
from demo_courses c
join public.course_opens x on x.course_id = c.id
join demo_people d on d.profile_id = x.profile_id
where pg_temp.pick('z' || c.id::text || d.sidh_id) < 20 + pg_temp.pick(c.title) / 2 and x.opened_on < current_date - 30
on conflict (id) do nothing;

-- About a third of people applied for one job in their own state and sector.
create temporary table demo_applications on commit drop as
select md5('equiskill-demo-application:' || d.sidh_id)::uuid as id, d.profile_id, j.id as job_id, j.status as job_status, t.applied_at,
  case when pg_temp.pick('t' || d.sidh_id) < 16 then 'selected' when pg_temp.pick('t' || d.sidh_id) < 32 then 'shortlisted'
    when pg_temp.pick('t' || d.sidh_id) < 52 then 'in_review' when pg_temp.pick('t' || d.sidh_id) < 74 or j.status <> 'open' then 'rejected'
    else 'applied' end as status,
  6 + pg_temp.pick('h' || d.sidh_id) / 3 as days
from demo_people d
join lateral (
  select j.id, j.status, j.opened_at, j.closed_at from public.jobs j join public.companies c on c.id = j.company_id and c.verified
  where j.state = d.state and j.sector = d.sector and j.listing_type = 'job' and substr(j.id::text, 15, 1) = '5'
  order by md5(j.id::text || d.sidh_id) limit 1
) j on true
cross join lateral (
  select j.opened_at + (coalesce(j.closed_at, now()) - j.opened_at) * pg_temp.pick('u' || d.sidh_id) / 100 as applied_at
) t
where d.graduate_status <> 'in_training' and pg_temp.pick('a' || d.sidh_id) < 35 and t.applied_at is not null;

insert into public.job_applications (id, job_id, profile_id, status, created_at, updated_at)
select id, job_id, profile_id, status, applied_at, least(now(), applied_at + make_interval(days => days)) from demo_applications
on conflict do nothing;

insert into public.application_events (id, application_id, status, created_at)
select md5('equiskill-demo-event:' || s.status || a.id::text)::uuid, a.id, s.status, least(now(), a.applied_at + a.days * s.share * interval '1 day')
from demo_applications a
join public.job_applications saved on saved.id = a.id
join (values ('applied', 0.0, 0), ('in_review', 0.3, 1), ('shortlisted', 0.6, 2), ('selected', 1.0, 3), ('rejected', 1.0, 9)) s (status, share, step)
  on s.step = 0 or s.status = a.status
  or (a.status in ('selected', 'shortlisted') and s.step < 3) or (a.status = 'rejected' and s.step = 1)
on conflict (id) do nothing;

-- Invented first scores, as if recorded when training began.
update public.readiness_baselines b set
  readiness = 10 + 10 + 6 * (pg_temp.pick('r' || d.sidh_id) % 3), graduate_status = 'in_training', recorded_at = d.created_at
from demo_people d where b.profile_id = d.profile_id and d.graduate_status = 'graduated';

commit;
