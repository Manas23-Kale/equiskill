-- EquiSkill Phase 10: outcome updates after registration, with a history. Run after phase9_analytics.sql.
-- Additive and safe to re-run. Nothing existing is changed or removed.

begin;

-- One row per saved change: who, when, why, and each value before and after. The server can add
-- and read rows but not edit or delete them. Rows go only when the candidate's record goes.
create table if not exists public.outcome_updates (
  id                   uuid primary key default gen_random_uuid(),
  candidate_outcome_id uuid not null references public.candidate_outcomes (id) on delete cascade,
  changed_by           uuid references public.profiles (id) on delete set null,
  changed_by_role      text not null check (changed_by_role in ('admin', 'employer')),
  changes              jsonb not null check (jsonb_typeof(changes) = 'object'),
  note                 text check (char_length(note) <= 300),
  created_at           timestamptz not null default now()
);
create index if not exists outcome_updates_outcome_idx on public.outcome_updates (candidate_outcome_id, created_at desc);

alter table public.outcome_updates enable row level security;
revoke all on public.outcome_updates from anon, authenticated, service_role;
grant select, insert on public.outcome_updates to service_role;
drop policy if exists service_role_all on public.outcome_updates;
create policy service_role_all on public.outcome_updates for all to service_role using (true) with check (true);

-- People a company selected for a job here, who are not recorded as its hire and not at work with
-- another company. The company may record them as its hire.
create or replace function public.hires_to_record(p_company uuid)
returns table (id uuid, full_name text, job_title text, updated_at timestamptz)
language sql stable set search_path = ''
as $$
  select distinct on (p.full_name, o.id) o.id, p.full_name, j.title, o.updated_at
  from public.job_applications a
  join public.jobs j on j.id = a.job_id and j.company_id = p_company and j.listing_type = 'job'
  join public.profiles p on p.id = a.profile_id and p.role = 'candidate'
  join lateral (
    select * from public.candidate_outcomes co where co.profile_id = p.id order by co.updated_at desc limit 1
  ) o on true
  where a.status = 'selected'
    and o.company_id is distinct from p_company
    and (o.company_id is null or o.employment_status not in ('employed', 'apprentice'))
  order by p.full_name, o.id, a.updated_at desc;
$$;

-- Saves p.set on one outcome and records the change, together or not at all.
--   p: { outcome, actor, company, seen, set, note }. company is the employer's, from the login session.
-- Reviewers may set every field. A verified company may set only status, pay and months, and only
-- for its own hires or people from hires_to_record.
-- Returns saved, same, changed (someone else saved first), not_found or not_allowed.
create or replace function public.update_outcome(p jsonb)
returns text language plpgsql set search_path = ''
as $$
declare
  v_role    text;
  v_company uuid := (p ->> 'company')::uuid;
  v_set     jsonb := p -> 'set';
  o         public.candidate_outcomes%rowtype;
  n         public.candidate_outcomes%rowtype;
  v_changes jsonb;
begin
  select role into v_role from public.profiles where id = (p ->> 'actor')::uuid;
  if v_role is null or v_role not in ('admin', 'employer') then return 'not_allowed'; end if;

  select * into o from public.candidate_outcomes where id = (p ->> 'outcome')::uuid for update;
  if not found then return 'not_found'; end if;

  if v_role = 'employer' then
    if not exists (select 1 from public.companies where id = v_company and verified) then return 'not_allowed'; end if;
    if o.company_id is distinct from v_company
      and (coalesce(v_set ->> 'employment_status', '') not in ('employed', 'apprentice')
        or not exists (select 1 from public.hires_to_record(v_company) h where h.id = o.id)) then return 'not_found'; end if;
    v_set := (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(v_set)
              where key in ('employment_status', 'monthly_salary', 'retention_months'))
             || jsonb_build_object('company_id', v_company);
  end if;
  if o.updated_at is distinct from (p ->> 'seen')::timestamptz then return 'changed'; end if;

  n := o;
  if v_set ? 'graduate_status'    then n.graduate_status    := v_set ->> 'graduate_status'; end if;
  if v_set ? 'employment_status'  then n.employment_status  := v_set ->> 'employment_status'; end if;
  if v_set ? 'company_id'         then n.company_id         := (v_set ->> 'company_id')::uuid; end if;
  if v_set ? 'monthly_salary'     then n.monthly_salary     := (v_set ->> 'monthly_salary')::integer; end if;
  if v_set ? 'retention_months'   then n.retention_months   := (v_set ->> 'retention_months')::integer; end if;
  if v_set ? 'feedback_status'    then n.feedback_status    := v_set ->> 'feedback_status'; end if;
  if v_set ? 'last_feedback_date' then n.last_feedback_date := (v_set ->> 'last_feedback_date')::date; end if;
  -- Pay is for people in work. Someone who left keeps the company they left, so reports can count it.
  if n.employment_status in ('unemployed', 'not_in_labour_force') then n.monthly_salary := null; end if;
  if n.employment_status = 'self_employed' then n.company_id := null; end if;

  select jsonb_object_agg(k, jsonb_build_object('from', to_jsonb(o) -> k, 'to', to_jsonb(n) -> k)) into v_changes
  from unnest(array['graduate_status', 'employment_status', 'company_id', 'monthly_salary', 'retention_months',
                    'feedback_status', 'last_feedback_date']) k
  where to_jsonb(o) -> k is distinct from to_jsonb(n) -> k;
  if v_changes is null then return 'same'; end if;

  update public.candidate_outcomes set
    graduate_status = n.graduate_status, employment_status = n.employment_status, company_id = n.company_id,
    monthly_salary = n.monthly_salary, retention_months = n.retention_months,
    feedback_status = n.feedback_status, last_feedback_date = n.last_feedback_date
  where id = o.id;

  insert into public.outcome_updates (candidate_outcome_id, changed_by, changed_by_role, changes, note)
  values (o.id, (p ->> 'actor')::uuid, v_role, v_changes, nullif(p ->> 'note', ''));

  -- Checks were made on the old job, so a different job or employer needs checking again.
  if v_changes ?| array['employment_status', 'company_id'] then
    update public.outcome_verifications set
      employer_confirmed_at = null, employer_confirmed_by = null, verified_at = null, verified_by = null
    where candidate_outcome_id = o.id;
  end if;
  -- An employer that records someone as working for it has confirmed the hire.
  if v_role = 'employer' and n.employment_status in ('employed', 'apprentice') then
    insert into public.outcome_verifications (candidate_outcome_id, employer_confirmed_at, employer_confirmed_by)
    values (o.id, now(), (p ->> 'actor')::uuid)
    on conflict (candidate_outcome_id) do update set
      employer_confirmed_at = excluded.employer_confirmed_at, employer_confirmed_by = excluded.employer_confirmed_by;
  end if;
  return 'saved';
end;
$$;

revoke execute on function public.hires_to_record(uuid), public.update_outcome(jsonb) from public, anon, authenticated;
grant execute on function public.hires_to_record(uuid), public.update_outcome(jsonb) to service_role;

commit;

notify pgrst, 'reload schema';
