-- OPTIONAL AND PERMANENT: deletes the seeded demo records when real use begins.
-- Take a backup first. This is not a migration, so do not run it before the final demo.
--
-- Demo people have login IDs starting with DEMO-. Demo companies and jobs came from
-- scripts/seed.ts, which gives them version 5 IDs; real ones get version 4 IDs.

begin;

-- Companies approved by the shared demo reviewer go back to the queue for a real one.
do $$
begin
  if to_regclass('public.company_verifications') is not null then
    update public.companies c set verified = false
    from public.company_verifications v join public.profiles r on r.id = v.decided_by
    where v.company_id = c.id and v.status = 'verified' and r.sidh_id like 'DEMO-%';
    update public.company_verifications v set status = 'pending', decided_at = null, updated_at = now()
    from public.profiles r where r.id = v.decided_by and v.status = 'verified' and r.sidh_id like 'DEMO-%';
  end if;
end;
$$;

delete from public.otp_verifications where sidh_id like 'DEMO-%';

-- Also removes their outcomes, skills, consent, proof records and call logs.
delete from public.profiles where sidh_id like 'DEMO-%';

-- Also removes the companies' listings. A company linked to a real person is kept.
delete from public.companies c
where substr(c.id::text, 15, 1) = '5'
  and not exists (select 1 from public.profiles p where p.company_id = c.id)
  and not exists (select 1 from public.candidate_outcomes o where o.company_id = c.id);

-- What is left. If these numbers look wrong, change "commit" to "rollback" and run it again.
select
  (select count(*) from public.profiles)           as profiles,
  (select count(*) from public.candidate_outcomes) as outcomes,
  (select count(*) from public.companies)          as companies,
  (select count(*) from public.jobs)               as jobs;

commit;
