-- EquiSkill Phase 7: login PINs, job applications, certificates and saved resume drafts.
-- Run after phase5_platform.sql and phase6_hardening.sql. Only adds; safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- Tables and columns
-- ---------------------------------------------------------------------------

-- A salted, slow hash of the PIN, never the PIN itself. Kept apart from profiles so no
-- ordinary query can return it.
create table if not exists public.login_pins (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  pin_hash   text not null,
  updated_at timestamptz not null default now()
);

-- 'reset' codes prove the phone and set a new PIN. They cannot be used without one.
alter table public.otp_verifications
  add column if not exists purpose text not null default 'login' check (purpose in ('login', 'reset'));

-- resume_draft holds details read from a resume that the candidate has not confirmed yet.
-- It is never shown to employers.
alter table public.candidate_profiles
  add column if not exists resume_draft jsonb,
  add column if not exists share_certificates boolean not null default false;

alter table public.consent_records drop constraint if exists consent_records_purpose_check;
alter table public.consent_records add constraint consent_records_purpose_check check (
  purpose in ('terms', 'followup_calls', 'employer_visibility', 'share_contact', 'share_certificates'));

create table if not exists public.job_applications (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null references public.jobs (id) on delete cascade,
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  status        text not null default 'applied'
    check (status in ('applied', 'in_review', 'shortlisted', 'selected', 'rejected', 'withdrawn')),
  message       text check (char_length(message) <= 500),
  share_contact boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (job_id, profile_id)
);

-- Every status an application has had. Rows are never updated.
create table if not exists public.application_events (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.job_applications (id) on delete cascade,
  status         text not null,
  created_at     timestamptz not null default clock_timestamp()
);

create table if not exists public.candidate_certificates (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  title        text not null check (char_length(title) between 2 and 120),
  issuer       text not null check (char_length(issuer) between 2 and 120),
  issued_on    date,
  file_name    text check (char_length(file_name) <= 200),
  storage_path text,
  created_at   timestamptz not null default now()
);

create index if not exists job_applications_profile_idx on public.job_applications (profile_id, updated_at desc);
create index if not exists application_events_application_idx on public.application_events (application_id, created_at);
create index if not exists candidate_certificates_profile_idx on public.candidate_certificates (profile_id, created_at desc);

-- Server only: none of this is readable with the public key.
do $$
declare
  t text;
begin
  foreach t in array array['login_pins', 'job_applications', 'application_events', 'candidate_certificates']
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

-- Creates the account and its PIN together, or neither.
create or replace function public.register_with_pin(p jsonb, p_pin_hash text)
returns text language plpgsql set search_path = ''
as $$
declare
  v_login text := public.register_account(p);
begin
  insert into public.login_pins (profile_id, pin_hash)
  select id, p_pin_hash from public.profiles where sidh_id = v_login;
  return v_login;
end;
$$;

-- Saves confirmed details, clears the resume draft and records each consent that changed.
create or replace function public.save_candidate_details(p_profile_id uuid, p jsonb)
returns void language plpgsql set search_path = ''
as $$
declare
  v_new boolean := (p ->> 'share_certificates')::boolean;
  v_old boolean;
begin
  perform public.save_candidate_profile(p_profile_id, p);
  select share_certificates into v_old from public.candidate_profiles where profile_id = p_profile_id for update;
  update public.candidate_profiles set share_certificates = v_new, resume_draft = null where profile_id = p_profile_id;
  if v_old is distinct from v_new then
    insert into public.consent_records (profile_id, purpose, granted) values (p_profile_id, 'share_certificates', v_new);
  end if;
end;
$$;

-- Applies to an open listing of a verified company. Someone who withdrew may apply again.
create or replace function public.apply_to_job(p_profile_id uuid, p_job_id uuid, p_message text, p_share_contact boolean)
returns uuid language plpgsql set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (
    select 1 from public.jobs j join public.companies c on c.id = j.company_id and c.verified
    where j.id = p_job_id and j.status = 'open'
  ) then
    raise exception 'listing is not open' using errcode = 'P0002';
  end if;

  insert into public.job_applications as a (job_id, profile_id, message, share_contact)
  values (p_job_id, p_profile_id, p_message, p_share_contact)
  on conflict (job_id, profile_id) do update set
    status = 'applied', message = excluded.message, share_contact = excluded.share_contact, updated_at = now()
    where a.status = 'withdrawn'
  returning a.id into v_id;
  if v_id is null then
    raise exception 'already applied' using errcode = '23505';
  end if;

  insert into public.application_events (application_id, status) values (v_id, 'applied');
  return v_id;
end;
$$;

-- Moves an application of one of this company's own listings. Returns false if there is none.
create or replace function public.set_application_status(p_id uuid, p_company_id uuid, p_status text)
returns boolean language plpgsql set search_path = ''
as $$
declare
  v_old text;
begin
  if p_status not in ('in_review', 'shortlisted', 'selected', 'rejected') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  select a.status into v_old from public.job_applications a
  join public.jobs j on j.id = a.job_id and j.company_id = p_company_id
  where a.id = p_id and a.status <> 'withdrawn' for update of a;
  if v_old is null then return false; end if;
  if v_old <> p_status then
    update public.job_applications set status = p_status, updated_at = now() where id = p_id;
    insert into public.application_events (application_id, status) values (p_id, p_status);
  end if;
  return true;
end;
$$;

-- The employer stops seeing a withdrawn application, and its message is erased.
create or replace function public.withdraw_application(p_id uuid, p_profile_id uuid)
returns boolean language plpgsql set search_path = ''
as $$
begin
  update public.job_applications
  set status = 'withdrawn', message = null, share_contact = false, updated_at = now()
  where id = p_id and profile_id = p_profile_id and status <> 'withdrawn';
  if not found then return false; end if;
  insert into public.application_events (application_id, status) values (p_id, 'withdrawn');
  return true;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'register_with_pin(jsonb, text)', 'save_candidate_details(uuid, jsonb)',
    'apply_to_job(uuid, uuid, text, boolean)', 'set_application_status(uuid, uuid, text)',
    'withdraw_application(uuid, uuid)'
  ]
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;

commit;

notify pgrst, 'reload schema';
