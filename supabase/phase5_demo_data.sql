-- EquiSkill Phase 5 SAMPLE DATA (optional). Run after phase5_platform.sql. Safe to re-run.
-- Gives the seeded DEMO- candidates and jobs invented skills, consents, proof and verification
-- stages, so search and analytics have something to show. Real records are never touched:
--   * people: only SIDH IDs like DEMO-MH-00001 (not the three demo logins)
--   * jobs:   only IDs made by scripts/seed.ts (UUID version 5; the database makes version 4)

begin;

create temporary table demo_skills (sector text, position integer, skill text) on commit drop;
insert into demo_skills values
  ('Agriculture', 1, 'Drip irrigation setup'), ('Agriculture', 2, 'Soil and water testing'),
  ('Agriculture', 3, 'Food safety and hygiene'), ('Agriculture', 4, 'Record keeping'),
  ('Automotive', 1, 'Engine and brake servicing'), ('Automotive', 2, 'Reading technical drawings'),
  ('Automotive', 3, 'Workshop safety'), ('Automotive', 4, 'Diagnostic tools'),
  ('Construction', 1, 'Reading site plans'), ('Construction', 2, 'Measuring and levelling'),
  ('Construction', 3, 'Site safety'), ('Construction', 4, 'Hand and power tools'),
  ('Electronics', 1, 'Soldering'), ('Electronics', 2, 'Fault finding with a multimeter'),
  ('Electronics', 3, 'Electrical safety'), ('Electronics', 4, 'Reading circuit diagrams'),
  ('Healthcare', 1, 'Patient care basics'), ('Healthcare', 2, 'Infection control'),
  ('Healthcare', 3, 'Taking vital signs'), ('Healthcare', 4, 'Medical record keeping'),
  ('IT-ITeS', 1, 'Spreadsheets and documents'), ('IT-ITeS', 2, 'Typing speed and accuracy'),
  ('IT-ITeS', 3, 'Customer communication'), ('IT-ITeS', 4, 'Basic data security'),
  ('Retail and Logistics', 1, 'Stock management'), ('Retail and Logistics', 2, 'Billing and point of sale'),
  ('Retail and Logistics', 3, 'Customer service'), ('Retail and Logistics', 4, 'Safe lifting and packing'),
  ('Textiles and Apparel', 1, 'Machine operation'), ('Textiles and Apparel', 2, 'Quality checking'),
  ('Textiles and Apparel', 3, 'Reading patterns'), ('Textiles and Apparel', 4, 'Machine cleaning and care'),
  ('Tourism and Hospitality', 1, 'Guest communication'), ('Tourism and Hospitality', 2, 'Food safety and hygiene'),
  ('Tourism and Hospitality', 3, 'Booking systems'), ('Tourism and Hospitality', 4, 'Housekeeping standards');

-- A fixed number from 0 to 99 for any text, so every run gives the same data.
create or replace function pg_temp.pick(t text) returns integer language sql immutable
as $$ select (('x' || substr(md5(t), 1, 7))::bit(28)::integer) % 100 $$;

create temporary table demo_people on commit drop as
select p.id as profile_id, p.sidh_id, o.id as outcome_id, o.sector, o.employment_status, o.retention_months, o.company_id
from public.profiles p join public.candidate_outcomes o on o.profile_id = p.id
where p.sidh_id ~ '^DEMO-[A-Z]{2}-[0-9]{5}$';

-- Later skills in each list are rarer, which creates the skill gaps.
insert into public.candidate_profiles
  (profile_id, qualification, experience_years, summary, skills, visible_to_employers, share_contact, consent_followup)
select d.profile_id,
  (array['Class 10', 'Class 12', 'ITI', 'Diploma', 'Graduate'])[1 + pg_temp.pick('q' || d.sidh_id) % 5],
  d.retention_months / 12,
  'Sample profile for demonstration.',
  array(select s.skill from demo_skills s where s.sector = d.sector
        and (s.position = 1 or pg_temp.pick(s.skill || d.sidh_id) < 90 - s.position * 18) order by s.position),
  pg_temp.pick('v' || d.sidh_id) < 60,
  pg_temp.pick('v' || d.sidh_id) < 20,
  true
from demo_people d
on conflict (profile_id) do nothing;

update public.jobs j
set required_skills = array(
  select s.skill from demo_skills s where s.sector = j.sector
  and (s.position = 4 or pg_temp.pick(s.skill || j.id::text) < 60) order by s.position)
where substr(j.id::text, 15, 1) = '5' and j.required_skills = '{}' and j.listing_type = 'job';

-- One open sample program for half of the skills, at a verified seeded company.
insert into public.jobs
  (id, company_id, title, sector, state, district, min_salary, max_salary, status, listing_type, required_skills, description)
select md5('equiskill-demo-program:' || s.skill || s.sector)::uuid, c.id, s.skill || ' (4-week course)', s.sector,
  c.state, c.district, 0, 5000, 'open', 'program', array[s.skill], 'Sample program for demonstration.'
from demo_skills s
join lateral (
  select * from public.companies c where c.sector = s.sector and c.verified and substr(c.id::text, 15, 1) = '5'
  order by c.id limit 1
) c on true
where s.position in (2, 4) and (s.position = 2 or pg_temp.pick(s.skill) < 60)
on conflict (id) do nothing;

insert into public.proof_documents (id, candidate_outcome_id, document_type, file_name)
select md5('equiskill-demo-proof:' || d.sidh_id)::uuid, d.outcome_id, 'offer_letter', 'sample-offer-letter.pdf'
from demo_people d
where d.employment_status in ('employed', 'apprentice') and pg_temp.pick('p' || d.sidh_id) < 70
on conflict (id) do nothing;

insert into public.outcome_verifications (candidate_outcome_id, employer_confirmed_at, verified_at)
select d.outcome_id, now(), case when d.retention_months >= 6 and pg_temp.pick('p' || d.sidh_id) < 25 then now() end
from demo_people d
where d.company_id is not null and pg_temp.pick('p' || d.sidh_id) < 45
on conflict (candidate_outcome_id) do nothing;

commit;
