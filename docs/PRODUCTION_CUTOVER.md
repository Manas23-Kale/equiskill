# Production cutover

How to move EquiSkill from the public demo (`DEMO_MODE=true`) to real use (`DEMO_MODE=false`).
Work through the parts in order. The final demo should happen before part 3.

> **While `DEMO_MODE=true`, anyone can log in as `DEMO-CANDIDATE` or `DEMO-EMPLOYER`.** Do not collect real people's details until part 3 is done.

## 1. Start early: things that take days or weeks

| Item | Needed for | Notes |
|---|---|---|
| DLT registration (entity, sender header, message template) | SMS to Indian numbers | Done with a telecom operator's DLT portal, then added to the SMS provider account |
| Upgraded Twilio account | Calls and SMS to unverified numbers | Trial accounts reach only verified numbers |
| Contact for privacy requests and deletion | Holding real personal data | Put a shared inbox in `PRIVACY_CONTACT_EMAIL`, and the policies page shows it. Take advice on the Digital Personal Data Protection Act |

Register this template, or register your own wording and put it in `OTP_SMS_TEXT` with `{code}` where the OTP goes:

```
{#var#} is your EquiSkill login code. It expires in 5 minutes. Do not share it.
```

The text sent must match the registered template exactly, or operators may block it.

## 2. Prepare the database

Take a backup, then run these in the Supabase SQL Editor. Each is safe to run again and deletes nothing.

1. `supabase/phase4_announcements.sql` and `supabase/phase5_platform.sql`, if not already run
2. `supabase/phase6_hardening.sql`: rate limits
3. `supabase/phase6_proof_bucket.sql`: the private `proof-documents` bucket. The last result must show `public = false`
4. `supabase/phase7_applications.sql`: login PINs, job applications and certificates
5. `supabase/phase8_employer.sql`: job alerts, match scores, courses and company verification
6. `supabase/phase9_analytics.sql`: reviewer analytics, recommendations and PDF reports
7. `supabase/phase10_outcome_updates.sql`: outcome updates by reviewers and employers, with a history

`phase5_demo_data.sql` and `phase9_demo_data.sql` are optional sample data for the demo. Do not run them for real use.

**Create a real reviewer.** There is no demo reviewer login, and reviewers cannot register themselves. Use the
reviewer's own mobile number and email, because the OTP goes there. They set their PIN with "Forgot your PIN, or never set one?" on the login page:

```sql
insert into public.profiles (sidh_id, role, full_name, email, primary_phone)
values ('REV-0001', 'admin', 'Full Name', 'name@example.com', '+91XXXXXXXXXX');
```

## 3. Switch over

### 3a. Rotate keys

The demo used these keys, and old deployments still hold them. Collect the new values first, then deploy (3b), then revoke the old ones (3c).

- [ ] `OTP_HASH_SECRET`: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. This logs everyone out. PINs are hashed with it too unless `PIN_HASH_SECRET` is set. **To keep existing PINs, first set `PIN_HASH_SECRET` to the current `OTP_HASH_SECRET`, then change `OTP_HASH_SECRET`.** Deploy both together. If the old secret has leaked, use a new value for both: everyone then resets their PIN by OTP
- [ ] `SUPABASE_SERVICE_ROLE_KEY`: create a new secret key in Supabase, Project Settings, API Keys
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`: change it too if you disable the legacy keys
- [ ] Database password: Supabase, Database settings. Only `DATABASE_URL` uses it, and the website does not
- [ ] `TWILIO_AUTH_TOKEN`: create a secondary token in Twilio. Twilio signs webhooks with the **primary** token, so promote it as you deploy
- [ ] Any key that was ever pasted into a chat, screenshot or commit

### 3b. Set Vercel variables and deploy

`vercel env add` asks for the value, so secrets stay out of your shell history. If a name already exists, remove it first.

```bash
npm i -g vercel
vercel link

# Repeat the next two lines for each rotated key
vercel env rm OTP_HASH_SECRET production
vercel env add OTP_HASH_SECRET production

vercel env rm DEMO_MODE production
vercel env add DEMO_MODE production              # false
vercel env add PIN_HASH_SECRET production        # see 3a
vercel env add PRIVACY_CONTACT_EMAIL production  # a shared inbox
vercel env add APP_BASE_URL production           # https://equiskill-red.vercel.app
vercel env add OTP_SMS_PROVIDER production       # twilio
vercel env add SMTP_USER production              # noreply.equiskill@gmail.com, see "Email by Gmail" below
vercel env add SMTP_PASS production
vercel env add TWILIO_SMS_FROM production        # Messaging Service ID (MG...) or sender header
vercel env add PROOF_STORAGE_BUCKET production   # proof-documents

# Preview sites share the same database, so demo mode must be off there too
vercel env rm DEMO_MODE preview
vercel env add DEMO_MODE preview                 # false

vercel env ls
vercel --prod
```

The Maharashtra seal, the Skill India logo and the leader's portrait stay hidden unless `NEXT_PUBLIC_SHOW_OFFICIAL_MARKS` and `NEXT_PUBLIC_SHOW_LEADER_PORTRAIT` are `true`. Turn them on only with written clearance, and otherwise delete the files from `public/`, because they can still be opened by address. The trainee photo on the home page shows Skill India logos on the uniforms, so clear or replace that too.

Keep `NEXT_PUBLIC_SHOW_SIDH_LOGIN_PANEL` unset. It puts a "Welcome to Skill India Digital Hub" picture beside the login form, which can pass for the government login and get the site reported as phishing.

`APP_BASE_URL` must be the final address. A redirect, such as to a custom domain, breaks call updates.

### 3c. Close the old doors

**Old deployments keep the settings they were built with, including `DEMO_MODE=true`.** Their addresses still work after you deploy.

- [ ] Revoke the old Supabase key and the old Twilio token. Old deployments then lose access to the data
- [ ] Delete old deployments in Vercel, or turn on Deployment Protection for them
- [ ] Do not use Instant Rollback to a deployment made before the cutover

### 3d. Check companies approved during the demo

Earlier versions had a `DEMO-ADMIN` login that anyone could use, so approvals it made cannot be trusted. This sends them back to the queue. Run it **before** deleting the `DEMO-ADMIN` row, because deleting that row erases which approvals were its own. The script in 3e does the same.

```sql
with sent_back as (
  update public.company_verifications v set status = 'pending', decided_at = null, decided_by = null, updated_at = now()
  from public.profiles r where r.id = v.decided_by and r.sidh_id like 'DEMO-%' and v.status = 'verified'
  returning v.company_id
)
update public.companies set verified = false where id in (select company_id from sent_back);
```

### 3e. Remove sample records (optional, permanent)

`supabase/cutover_remove_demo_data.sql` deletes the `DEMO-` people and seeded companies. Otherwise sample records stay in the
charts and in candidate search. Do not run `scripts/seed.ts` against this database again.

## 4. Check the live site

```bash
SITE=https://equiskill-red.vercel.app

# Demo login: expect 400 or 401, never 200
curl -s -o /dev/null -w "%{http_code}\n" -X POST $SITE/api/auth/request-otp -H "Content-Type: application/json" -d '{"sidh_id":"DEMO-CANDIDATE"}'

# Reviewer data without a login: expect 401
curl -s -o /dev/null -w "%{http_code}\n" $SITE/api/admin/outcomes

# Unsigned webhook: expect 403. 503 means APP_BASE_URL or TWILIO_AUTH_TOKEN is missing
curl -s -o /dev/null -w "%{http_code}\n" -X POST $SITE/api/webhooks/twilio-status

# Demo wording: expect 0
curl -s $SITE/ | grep -c "Demonstration project"
```

Then, by hand:

- [ ] The reviewer sets a PIN by OTP, logs out, then logs in with the PIN and an OTP
- [ ] Register a test candidate on your own phone, log in, and turn on follow-up calls under Skills and certificates
- [ ] Attach a PDF. The candidate and the reviewer can both open it
- [ ] Register a test employer, log in and upload a document. The reviewer opens it and approves the company
- [ ] The employer publishes a job. A candidate with job alerts on sees the alert
- [ ] The candidate applies for a job. The employer sees the alert, and the candidate sees the status change
- [ ] The reviewer opens Analytics and reports, chooses a state and downloads a PDF
- [ ] Place one follow-up call to your phone with your own message, in English and in Hindi. You hear the previewed text, and the call log keeps it and moves from Queued to Completed
- [ ] Call the secondary number. The message does not mention training or work

## If something goes wrong

| What you see | Likely cause |
|---|---|
| "We cannot send an OTP to this account" | The number on record is not an Indian mobile |
| "OTP delivery is not connected yet" | Neither `OTP_SMS_PROVIDER` nor `SMTP_PASS` is set, or it was set without a redeploy |
| "SMTP failed (EAUTH, 535)" in the logs | `SMTP_USER` or `SMTP_PASS` is wrong, or the app password was made in another Gmail account |
| People get in with a PIN and no OTP | Neither SMS nor email is connected. Connect one before holding real records |
| "Log in once with an OTP sent to your mobile number" | Sharing a number and follow-up calls need an SMS OTP. An email OTP does not prove who owns the phone |
| "The OTP could not be sent" | The provider refused it. Vercel logs show its error code, never the OTP |
| Accepted, but no SMS arrives | The text or sender does not match DLT. See the message log in Twilio |
| "Invalid or disallowed parameters" on a call | A Twilio trial account. Set `APP_BASE_URL` and redeploy. If it still happens, upgrade the account. The log line has Twilio's code and link |
| Calls stay at Queued | The call has not ended yet, `APP_BASE_URL` is wrong, or the log shows "signature rejected". "Refresh call log" asks Twilio directly |
| "File storage is not available" | See `docs/STORAGE_SETUP.md` |
| "Analytics is not set up yet" | Run `supabase/phase9_analytics.sql` |
| "Outcome updates are not set up yet" | Run `supabase/phase10_outcome_updates.sql` |
| "[rate-limit] not active" in the logs | Run `supabase/phase6_hardening.sql` |

## Limits now in place

| Action | Limit |
|---|---|
| Asking for an OTP | One a minute, 10 in 15 minutes and 30 a day per ID; 60 in 15 minutes per network address |
| All OTPs sent | 1,000 a day (`OTP_DAILY_LIMIT`) |
| Entering an OTP | 5 tries per code; 120 in 15 minutes per network address |
| Entering a PIN | 5 wrong tries in 15 minutes per ID or number; 20 a day per account |
| Applying for jobs | 30 an hour per candidate |
| Registering | 40 an hour per network address; 100 an hour in total |
| Live follow-up calls | 60 an hour |
| PDF reports | 60 in 10 minutes per network address |

## Email by Gmail

Email carries login, registration and PIN reset OTPs, and the welcome email with the registration ID.

1. Log in to Google as `noreply.equiskill@gmail.com`, turn on 2-Step Verification, then create an app password at <https://myaccount.google.com/apppasswords>
2. In Vercel, set `SMTP_USER` to `noreply.equiskill@gmail.com` and `SMTP_PASS` to that account's app password. Never use a personal account. `SMTP_HOST`, `SMTP_PORT` and `SMTP_SECURE` default to Gmail's values, and `SMTP_FROM` is optional: remove it or set it to `EquiSkill <noreply.equiskill@gmail.com>`
3. Set `APP_BASE_URL`, so the welcome email links to the right login page, and `OTP_DAILY_LIMIT=300`, because Gmail limits daily sending
4. Redeploy, then register with your own email address and log in

Once email is on:

- Every real login needs a PIN and an OTP. Someone whose email on record is wrong cannot log in until it is corrected
- Reviewers can log in, and set their first PIN with "Forgot your PIN, or never set one?"
- With SMS on as well, login codes go by SMS first, and by email when that fails
- `npm run test:email` checks these flows without sending anything
