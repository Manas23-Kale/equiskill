# File storage setup

Proof documents, certificates and companies' legal documents are kept in one **private** Supabase Storage bucket. Until it is set up, candidates can still
record a document, but only its name and type are saved.
Employers cannot upload legal documents without it, so **no new employer can be approved**.

## Steps

1. **Create the bucket.** Do one of these:
   - Run `npm run setup:storage`. It reads `.env.local`, creates the bucket and tests it with a small file, which it deletes.
   - Or run `supabase/phase6_proof_bucket.sql` in the Supabase SQL Editor. The last result must show `public = false`.
2. **Set the variable** `PROOF_STORAGE_BUCKET=proof-documents`:
   - On your computer: in `.env.local`, then restart `npm run dev`.
   - On Vercel: `vercel env add PROOF_STORAGE_BUCKET production`, then `vercel --prod`.
3. **Check it.** Log in as a reviewer and open Verification. It should say "File storage is ready".

Certificates also need `supabase/phase7_applications.sql`, and legal documents need `supabase/phase8_employer.sql`.

## How it works

| Step | What happens |
|---|---|
| Upload | The server checks the login, that the bucket is private, the size (4 MB) and the file's real type (PDF, PNG or JPG) |
| Storing | The file gets a random name. The person's own file name is kept only in the database |
| Opening | The server checks who is asking, then gives a signed link that works for 60 seconds |
| Who can open | Proof: the candidate and reviewers. Certificates: the candidate only. Legal documents: that company and reviewers. The shared demo reviewer can open only legal documents uploaded in demo mode |
| Deleting | Deleting a certificate also deletes its file |

No storage policies are needed. Without one, the public key can neither read nor write these files.

## Problems

| What you see on the Verification page | What to do |
|---|---|
| "File storage is not set up" | Do step 2, then redeploy. Vercel applies new variables only to new deployments |
| "The storage bucket could not be found" | The name in `PROOF_STORAGE_BUCKET` does not match the bucket, or the service role key is wrong |
| "The storage bucket is public" | Run step 1 again. It makes the bucket private |
