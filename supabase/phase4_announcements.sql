-- EquiSkill Phase 4: announcements shown on the home page and candidate portal.
-- Run after schema.sql. Adds one table, changes nothing else, and is safe to re-run.
-- Until it is run, the site works as before and no announcement is shown.

begin;

create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  message    text not null check (char_length(message) between 1 and 300),
  active     boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists announcements_active_idx on public.announcements (active, created_at desc);

alter table public.announcements enable row level security;

revoke all on public.announcements from anon, authenticated;
-- Column grant: the public can read the message, but not who wrote it.
grant select (id, message, active, created_at) on public.announcements to anon, authenticated;
grant select, insert, update, delete on public.announcements to service_role;

drop policy if exists service_role_all on public.announcements;
create policy service_role_all on public.announcements
  for all to service_role using (true) with check (true);

drop policy if exists public_read_active_announcements on public.announcements;
create policy public_read_active_announcements on public.announcements
  for select to anon, authenticated using (active);

commit;

-- Tell the Supabase API about the new table straight away.
notify pgrst, 'reload schema';
