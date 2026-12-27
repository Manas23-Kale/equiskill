-- EquiSkill Phase 6: rate limits for login codes, registration and calls.
-- Run after phase5_platform.sql. Only adds; safe to re-run.

begin;

-- One row per limit being counted. Network addresses are stored only as keyed hashes.
create table if not exists public.rate_limits (
  key        text primary key,
  hits       integer not null,
  expires_at timestamptz not null
);
create index if not exists rate_limits_expires_idx on public.rate_limits (expires_at);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant select, insert, update, delete on public.rate_limits to service_role;
drop policy if exists service_role_all on public.rate_limits;
create policy service_role_all on public.rate_limits for all to service_role using (true) with check (true);

-- p_limits is a list of { key, max, seconds }. Counts one use of each in order, and stops at
-- the first that is used up. Returns the seconds to wait, or 0 when the action is allowed.
-- Each row is locked while it is counted, so parallel requests cannot slip past a limit.
create or replace function public.take_rate_limits(p_limits jsonb)
returns integer language plpgsql set search_path = ''
as $$
declare
  item  jsonb;
  v_row public.rate_limits;
begin
  if random() < 0.02 then
    delete from public.rate_limits where expires_at < now() - interval '1 day';
  end if;

  for item in select value from jsonb_array_elements(p_limits) loop
    insert into public.rate_limits as r (key, hits, expires_at)
    values (item ->> 'key', 1, now() + make_interval(secs => (item ->> 'seconds')::integer))
    on conflict (key) do update set
      hits       = case when r.expires_at <= now() then 1 else least(r.hits, (item ->> 'max')::integer) + 1 end,
      expires_at = case when r.expires_at <= now() then excluded.expires_at else r.expires_at end
    returning * into v_row;

    if v_row.hits > (item ->> 'max')::integer then
      return greatest(1, ceil(extract(epoch from v_row.expires_at - now())))::integer;
    end if;
  end loop;
  return 0;
end;
$$;

revoke all on function public.take_rate_limits(jsonb) from public, anon, authenticated;
grant execute on function public.take_rate_limits(jsonb) to service_role;

commit;

-- Tell the Supabase API about the new function.
notify pgrst, 'reload schema';
