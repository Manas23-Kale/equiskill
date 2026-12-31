// Runs the real login, registration and PIN reset routes with a mocked SMTP transport.
//   npm run test:email
// No email is sent, and no database or network is used.
import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import nodemailer from "nodemailer";
import { createFakeDatabase } from "./fakeDatabase";

interface Sent {
  from: string | { name: string; address: string };
  to: { address: string };
  subject: string;
  text: string;
  html: string;
}

const database = createFakeDatabase();
const afterTasks: (() => Promise<void>)[] = [];
const cookies: string[] = [];
Object.assign(globalThis, { fakeSupabase: database.client, afterTasks, cookieJar: { set: (_name: string, value: string) => cookies.push(value) } });

const PASSWORD = "abcd efgh ijkl mnop";
const PIN = "573921";
const sent: Sent[] = [];
const logs: string[] = [];
let options: Record<string, unknown> = {};
let failure: Error | null = null;

mock.method(nodemailer, "createTransport", (given: Record<string, unknown>) => {
  options = given;
  return {
    sendMail: async (message: Sent) => {
      if (failure) throw failure;
      sent.push(message);
    },
    verify: async () => {
      if (failure) throw failure;
    },
    close() {},
  };
});
for (const level of ["log", "warn", "error"] as const) mock.method(console, level, (...parts: unknown[]) => void logs.push(parts.join(" ")));

process.env.OTP_HASH_SECRET = "test-secret";
const requestOtp = await import("../src/app/api/auth/request-otp/route");
const verifyOtp = await import("../src/app/api/auth/verify-otp/route");
const register = await import("../src/app/api/auth/register/route");
const { hashPin } = await import("../src/lib/pin");
const pinHash = await hashPin(PIN);

async function post(route: { POST: (request: Request) => Promise<Response> }, body: object) {
  const response = await route.POST(new Request("http://localhost/", { method: "POST", body: JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
}
/** Runs what the routes left for after the reply. */
async function finish() {
  for (const task of afterTasks.splice(0)) await task();
}
const codeIn = (email: Sent) => /OTP: (\d{6})/.exec(email.text)?.[1] ?? assert.fail("no OTP in the email");
const wrong = (code: string) => (code === "000000" ? "000001" : "000000");

const CANDIDATE = {
  role: "candidate", full_name: "Meera <b>Test</b>", email: "meera@example.org", primary_phone: "9811111111", state: "MH", district: "Pune",
  sector: "Construction", training_provider: "Test Centre", qualification: "ITI", graduate_status: "graduated", employment_status: "unemployed",
  consent_terms: true, pin: PIN,
};
const EMPLOYER = {
  role: "employer", full_name: "Asha Test", email: "asha@example.org", primary_phone: "9811111112", state: "MH", district: "Pune",
  sector: "Construction", company_name: "Test Co", registration_type: "gstin", registration_number: "27ABCDE1234F1Z5", consent_terms: true, pin: PIN,
};

beforeEach(() => {
  for (const rows of Object.values(database.tables)) rows.length = 0;
  for (const list of [sent, logs, cookies, afterTasks]) list.length = 0;
  failure = null;
  for (const name of Object.keys(process.env)) if (/^(SMTP_|OTP_(SMS|EMAIL)|DEMO_MODE|VERCEL_)/.test(name)) delete process.env[name];
  Object.assign(process.env, { SMTP_USER: "site@gmail.com", SMTP_PASS: PASSWORD, APP_BASE_URL: "https://equiskill.example" });
  database.addProfile({ sidh_id: "REAL-1", role: "candidate", email: "manas@gmail.com" }, pinHash);
  database.addProfile({ sidh_id: "REV-1", role: "admin", email: "reviewer@example.org" }, pinHash);
});

const login = { sidh_id: "REAL-1", role: "candidate", pin: PIN };

test("login: the OTP goes to the email on record, and the reply shows only a masked address", async () => {
  const reply = await post(requestOtp, login);
  assert.equal(reply.status, 200);
  assert.equal(reply.body.email_sent_to, "m***@gmail.com");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to.address, "manas@gmail.com");
  const code = codeIn(sent[0]);
  assert.ok(sent[0].html.includes(code));
  assert.ok(!JSON.stringify(reply.body).includes(code));
  const [saved] = database.tables.otp_verifications;
  assert.equal(saved.email_sent, true);
  assert.ok(!JSON.stringify(saved.otp_code_hash).includes(code), "only a hash is stored");
  assert.equal(cookies.length, 0, "no session before the OTP");

  const bad = await post(verifyOtp, { ...login, otp_code: wrong(code) });
  assert.deepEqual([bad.status, bad.body.attempts_remaining], [401, 4]);
  assert.equal((await post(verifyOtp, { ...login, otp_code: code })).status, 200);
  assert.equal(cookies.length, 1);
  assert.equal(database.tables.profiles[0].phone_verified_at, null, "an email OTP does not prove the phone");
  assert.equal((await post(verifyOtp, { ...login, otp_code: code })).status, 400, "used once only");
});

test("login: expiry, the attempt limit and the resend wait still apply", async () => {
  await post(requestOtp, login);
  assert.equal((await post(requestOtp, login)).status, 429);
  assert.equal(sent.length, 1);
  const code = codeIn(sent[0]);
  for (let i = 0; i < 5; i++) await post(verifyOtp, { ...login, otp_code: wrong(code) });
  assert.equal((await post(verifyOtp, { ...login, otp_code: code })).status, 429);
  Object.assign(database.tables.otp_verifications[0], { attempts: 0, expires_at: new Date(Date.now() - 1000).toISOString() });
  assert.equal((await post(verifyOtp, { ...login, otp_code: code })).status, 400);
});

test("login: a wrong PIN sends nothing", async () => {
  assert.equal((await post(requestOtp, { ...login, pin: "999998" })).status, 401);
  assert.equal(sent.length, 0);
});

test("PIN reset: emails an OTP, says the same for an unknown ID, and saves the new PIN", async () => {
  const known = await post(requestOtp, { sidh_id: "REAL-1", role: "candidate", forgot_pin: true });
  const unknown = await post(requestOtp, { sidh_id: "NOBODY-1", role: "candidate", forgot_pin: true });
  assert.deepEqual(known, unknown);
  await finish();
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /PIN reset/);
  const reset = await post(verifyOtp, { sidh_id: "REAL-1", role: "candidate", otp_code: codeIn(sent[0]), new_pin: "604827" });
  assert.equal(reset.status, 200);
  database.tables.rate_limits.length = 0;
  assert.equal((await post(requestOtp, login)).status, 401, "old PIN refused");
  assert.equal((await post(requestOtp, { ...login, pin: "604827" })).status, 200);
});

test("a reviewer can set a first PIN and log in by email", async () => {
  await post(requestOtp, { sidh_id: "REV-1", role: "admin", forgot_pin: true });
  await finish();
  const reply = await post(verifyOtp, { sidh_id: "REV-1", role: "admin", otp_code: codeIn(sent[0]), new_pin: "604827" });
  assert.deepEqual([reply.status, reply.body.redirectTo], [200, "/admin"]);
});

for (const account of [CANDIDATE, EMPLOYER]) {
  test(`registration (${account.role}): confirms the email, then sends a welcome email with the exact ID`, async () => {
    const before = database.tables.profiles.length;
    const first = await post(register, account);
    assert.deepEqual([first.status, first.body.otp_required], [202, true]);
    assert.match(first.body.email_sent_to, /^[ma]\*\*\*@example\.org$/);
    assert.equal(database.tables.profiles.length, before, "no account yet");
    const code = codeIn(sent[0]);
    assert.equal((await post(register, { ...account, otp_code: wrong(code) })).status, 401);
    assert.equal((await post(register, { ...account, email: "other@example.org", otp_code: code })).status, 400, "code is tied to the address");

    const done = await post(register, { ...account, otp_code: code });
    assert.equal(done.status, 201);
    assert.equal(sent.length, 1, "the welcome email waits until after the reply");
    await finish();
    const welcome = sent[1];
    assert.equal(welcome.to.address, account.email);
    for (const part of [welcome.text, welcome.html]) {
      assert.ok(part.includes(done.body.login_id), "exact registration ID");
      assert.ok(part.includes(`https://equiskill.example/login?role=${account.role}`));
      assert.match(part, /not an official government website/);
      assert.match(part, account.role === "candidate" ? /job alerts/ : /legal documents/);
      assert.ok(!part.includes(PIN), "never the PIN");
    }
    assert.ok(!welcome.html.includes("<b>Test"), "names are escaped");
  });
}

test("registration still succeeds when the welcome email fails", async () => {
  await post(register, CANDIDATE);
  const otp_code = codeIn(sent[0]);
  failure = Object.assign(new Error(`535 bad login ${PASSWORD} for meera@example.org`), { code: "EAUTH", responseCode: 535 });
  assert.equal((await post(register, { ...CANDIDATE, otp_code })).status, 201);
  await finish();
  assert.match(logs.join("\n"), /\[welcome-email\] SMTP failed \(EAUTH, 535\)/);
  assert.doesNotMatch(logs.join("\n"), /abcd|meera/);
});

test("SMTP missing: login works by PIN, registration works, and a reset explains why it cannot", async () => {
  delete process.env.SMTP_PASS;
  const reply = await post(requestOtp, login);
  assert.deepEqual([reply.status, reply.body.redirectTo], [200, "/candidate"]);
  assert.equal((await post(register, CANDIDATE)).status, 201);
  await finish();
  const reset = await post(requestOtp, { sidh_id: "REAL-1", role: "candidate", forgot_pin: true });
  assert.equal(reset.status, 503);
  assert.match(reset.body.error, /not connected yet/);
  assert.equal(sent.length, 0);
});

test("SMTP failing: a clear error, and no usable code left behind", async () => {
  failure = Object.assign(new Error("no route"), { code: "ETIMEDOUT" });
  const reply = await post(requestOtp, login);
  assert.equal(reply.status, 502);
  assert.match(reply.body.error, /could not be sent/);
  assert.equal(database.tables.otp_verifications.length, 0);
  assert.equal((await post(register, CANDIDATE)).status, 502);
});

test("demo logins work in demo mode without any email, and are refused outside it", async () => {
  for (const [sidh_id, role] of [["DEMO-CANDIDATE", "candidate"], ["DEMO-EMPLOYER", "employer"]]) {
    database.addProfile({ sidh_id, role, email: "demo@example.com" });
    process.env.DEMO_MODE = "true";
    const reply = await post(requestOtp, { sidh_id, role });
    assert.match(reply.body.demo_otp, /^\d{6}$/);
    assert.equal((await post(verifyOtp, { sidh_id, role, otp_code: reply.body.demo_otp })).status, 200);
    process.env.DEMO_MODE = "false";
    assert.equal("demo_otp" in (await post(requestOtp, { sidh_id, role, pin: PIN })).body, false);
  }
  process.env.DEMO_MODE = "true";
  assert.equal("demo_otp" in (await post(requestOtp, login)).body, false, "real accounts never see a code");
  assert.deepEqual(sent.map((email) => email.to.address), ["manas@gmail.com"]);
});

test("there is no demo reviewer login, even in demo mode with the old row still there", async () => {
  process.env.DEMO_MODE = "true";
  const old = { sidh_id: "DEMO-ADMIN", role: "admin" };
  database.addProfile({ ...old, email: "demo@example.com" }, pinHash);
  assert.equal((await post(requestOtp, old)).status, 400);
  assert.equal((await post(requestOtp, { ...old, pin: PIN })).status, 401);
  await post(requestOtp, { ...old, forgot_pin: true });
  await finish();
  assert.equal((await post(verifyOtp, { ...old, otp_code: "123456" })).status, 400);
  assert.deepEqual([database.tables.otp_verifications.length, sent.length, cookies.length], [0, 0, 0]);

  const real = await post(requestOtp, { sidh_id: "REV-1", role: "admin", pin: PIN });
  assert.deepEqual([real.status, real.body.email_sent_to], [200, "r***@example.org"]);
  const done = await post(verifyOtp, { sidh_id: "REV-1", role: "admin", otp_code: codeIn(sent[0]) });
  assert.deepEqual([done.status, done.body.redirectTo], [200, "/admin"]);
});

test("the sender is the project's own account unless another is set", async () => {
  delete process.env.SMTP_USER;
  const sender = { name: "EquiSkill", address: "noreply.equiskill@gmail.com" };
  await post(requestOtp, login);
  await post(requestOtp, { sidh_id: "REV-1", role: "admin", forgot_pin: true });
  await finish();
  await post(register, CANDIDATE);
  await post(register, { ...CANDIDATE, otp_code: codeIn(sent[2]) });
  await finish();
  assert.deepEqual(sent.map((email) => email.subject), [
    "Your EquiSkill login OTP", "Your EquiSkill PIN reset OTP", "Your EquiSkill email verification OTP", "Welcome to EquiSkill",
  ]);
  for (const email of sent) {
    assert.deepEqual(email.from, sender);
    assert.ok(!("replyTo" in email));
  }
  assert.equal((options.auth as { user: string }).user, sender.address);
});

test("SMTP settings: Gmail defaults, encryption always on, nothing secret logged", async () => {
  await post(requestOtp, login);
  assert.deepEqual([options.host, options.port, options.secure], ["smtp.gmail.com", 465, true]);
  assert.deepEqual(options.auth, { user: "site@gmail.com", pass: "abcdefghijklmnop" });
  assert.deepEqual(sent[0].from, { name: "EquiSkill", address: "site@gmail.com" });
  const code = codeIn(sent[0]);
  assert.ok(!logs.join("\n").includes(code));

  database.tables.rate_limits.length = 0;
  Object.assign(process.env, { SMTP_HOST: "mail.example.org", SMTP_PORT: "587", SMTP_FROM: "EquiSkill <hello@example.org>" });
  await post(requestOtp, login);
  assert.deepEqual([options.host, options.port, options.secure, options.requireTLS], ["mail.example.org", 587, false, true]);
  assert.equal(sent[1].from, "EquiSkill <hello@example.org>");
});

const WORDS = { en: /^Your EquiSkill/, hi: /^आपका EquiSkill/, mr: /^तुमचा EquiSkill/ };

for (const [locale, subject] of Object.entries(WORDS)) {
  test(`language ${locale}: login, PIN reset and registration emails and messages follow it`, async () => {
    const sameLanguage = (text: string) => assert.equal(/[\u0900-\u097F]/.test(text), locale !== "en", text);
    const refused = await post(requestOtp, { ...login, locale, pin: "999998" });
    assert.equal(refused.status, 401);
    sameLanguage(refused.body.error);

    await post(requestOtp, { ...login, locale });
    const wait = await post(requestOtp, { ...login, locale });
    assert.equal(wait.status, 429);
    sameLanguage(wait.body.error);
    assert.match(wait.body.error, /\b60\b/);
    const code = codeIn(sent[0]);
    const bad = await post(verifyOtp, { ...login, locale, otp_code: wrong(code) });
    assert.equal(bad.body.attempts_remaining, 4);
    sameLanguage(bad.body.error);
    assert.equal((await post(verifyOtp, { ...login, locale, otp_code: code })).status, 200);

    await post(requestOtp, { sidh_id: "REV-1", role: "admin", forgot_pin: true, locale });
    await finish();
    const weak = await post(verifyOtp, { sidh_id: "REV-1", role: "admin", locale, otp_code: codeIn(sent[1]), new_pin: "111111" });
    assert.equal(weak.status, 400);
    sameLanguage(weak.body.error);

    const noName = await post(register, { ...CANDIDATE, locale, full_name: "" });
    assert.equal(noName.status, 400);
    sameLanguage(noName.body.error);
    const badGstin = await post(register, { ...EMPLOYER, locale, registration_number: "123" });
    assert.match(badGstin.body.error, /27ABCDE1234F1Z5/);
    sameLanguage(badGstin.body.error);
    assert.equal((await post(register, { ...CANDIDATE, locale })).status, 202);
    assert.equal(sent.length, 3);
    for (const email of sent) assert.match(email.subject, subject);
    const done = await post(register, { ...CANDIDATE, locale, otp_code: codeIn(sent[2]) });
    await finish();
    const welcome = sent.pop() ?? assert.fail("no welcome email");
    assert.ok(welcome.text.includes(done.body.login_id));
    assert.match(welcome.html, new RegExp(`<html lang="${locale}">`));
    for (const email of sent) assert.ok(!logs.join("\n").includes(codeIn(email)), "codes are never logged");
  });
}

test("a missing or unknown language means English", async () => {
  for (const locale of [undefined, null, "", "fr", "HI", "hi-IN", "__proto__", 1, ["hi"], { hi: 1 }]) {
    database.tables.rate_limits.length = 0;
    sent.length = 0;
    assert.equal((await post(requestOtp, { ...login, locale })).status, 200);
    assert.equal(sent[0].subject, "Your EquiSkill login OTP");
    assert.equal((await post(verifyOtp, { ...login, locale, otp_code: wrong(codeIn(sent[0])) })).body.error, "Incorrect OTP.");
  }
});

test("a server error does not reveal details in any language", async () => {
  const from = database.client.from;
  database.client.from = () => { throw new Error("secret database detail"); };
  try {
    for (const locale of ["en", "hi", "mr"]) {
      const reply = await post(requestOtp, { ...login, locale });
      assert.equal(reply.status, 500);
      assert.doesNotMatch(reply.body.error, /secret/);
    }
  } finally {
    database.client.from = from;
  }
});

const deliveries = () => logs.flatMap((line) => /^\[email-delivery\] (.*)$/.exec(line)?.[1] ?? []).map((line) => JSON.parse(line));
const forgot = { sidh_id: "REAL-1", role: "candidate", forgot_pin: true };

test("each delivery logs four safe facts only", async () => {
  await post(requestOtp, login);
  assert.deepEqual(deliveries(), [{ smtpConfigured: true, hasHostPortSecure: false, providerAccepted: true, errorCode: null }]);
  Object.assign(process.env, { SMTP_HOST: "smtp.gmail.com", SMTP_PORT: "465", SMTP_SECURE: "true" });
  failure = Object.assign(new Error(`535 bad login ${PASSWORD} for manas@gmail.com`), { code: "EAUTH", responseCode: 535 });
  database.tables.rate_limits.length = 0;
  assert.equal((await post(requestOtp, login)).status, 502);
  assert.deepEqual(deliveries()[1], { smtpConfigured: true, hasHostPortSecure: true, providerAccepted: false, errorCode: "EAUTH_535" });
  const all = logs.join("\n");
  for (const secret of [codeIn(sent[0]), PIN, "abcd", "@", "REAL-1", "smtp.gmail.com"]) assert.ok(!all.includes(secret), "nothing private in the logs");
});

test("PIN reset: a mail server that refuses the site is an error, the same for a known and an unknown ID", async () => {
  failure = Object.assign(new Error("bad login"), { code: "EAUTH", responseCode: 535 });
  for (const locale of ["en", "hi", "mr"]) {
    const known = await post(requestOtp, { ...forgot, locale });
    const unknown = await post(requestOtp, { ...forgot, locale, sidh_id: "NOBODY-1" });
    assert.equal(known.status, 502);
    assert.deepEqual(known, unknown);
    assert.equal(/[\u0900-\u097F]/.test(known.body.error), locale !== "en");
  }
  assert.equal(database.tables.otp_verifications.length, 0);
});

test("a 200 that sends no email says why in the log", async () => {
  await post(requestOtp, { ...forgot, sidh_id: "NOBODY-1" });
  await post(requestOtp, forgot);
  await finish();
  await post(requestOtp, forgot);
  await finish();
  delete process.env.SMTP_PASS;
  assert.equal((await post(requestOtp, login)).body.redirectTo, "/candidate");
  assert.deepEqual(deliveries().map(({ smtpConfigured, errorCode }) => [smtpConfigured, errorCode]), [[true, "NO_ACCOUNT"], [true, null], [true, "RESEND_WAIT"], [false, "OTP_OFF"]]);
});
