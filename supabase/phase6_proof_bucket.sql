-- EquiSkill Phase 6: private Storage bucket for proof files. Safe to re-run.
-- Then set PROOF_STORAGE_BUCKET=proof-documents in Vercel and redeploy.
--
-- No storage policies are added on purpose: without one, the public key can neither read nor
-- write these files. Only the server can, and it checks the login first.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proof-documents', 'proof-documents', false, 4194304, array['application/pdf', 'image/png', 'image/jpeg'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Check: must show public = false.
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'proof-documents';
