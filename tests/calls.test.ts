// Runs the real follow-up call route with a mocked Twilio client. No call is placed, and no
// database or network is used.
//   npm test
import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { createFakeDatabase } from "./fakeDatabase";

type Call = Record<string, string>;

const database = createFakeDatabase();
const calls: Call[] = [];
let failure: Error | null = null;
/** Refuses a request that holds this parameter, as a trial account does. */
let refused: string | null = null;
let cookie = "";
Object.assign(globalThis, {
  fakeSupabase: database.client,
  cookieJar: { get: () => ({ value: cookie }), set: (_name: string, value: string) => { cookie = value; } },
  fakeTwilio: () => ({
    calls: {
      create: async (call: Call) => {
        if (failure) throw failure;
        if (refused && refused in call) {
          throw Object.assign(new Error("Invalid or disallowed parameters provided"), { status: 400, code: 21000, moreInfo: "https://www.twilio.com/docs/errors/21000" });
        }
        calls.push(call);
        return { sid: "CA1", status: "queued" };
      },
    },
  }),
});
const network = mock.method(globalThis, "fetch", () => assert.fail("a test used the network"));
const logs: string[] = [];
for (const level of ["warn", "error"] as const) mock.method(console, level, (...parts: unknown[]) => void logs.push(parts.join(" ")));

Object.assign(process.env, {
  OTP_HASH_SECRET: "test-secret", TWILIO_ACCOUNT_SID: "ACtest", TWILIO_AUTH_TOKEN: "test", TWILIO_PHONE_NUMBER: "+15005550006",
  // An old setting that must no longer change what is said.
  TWILIO_VOICE_TEMPLATE_URL: "https://example.com/voice.xml",
});
const { POST } = await import("../src/app/api/admin/call-followup/route");
const voice = await import("../src/app/api/webhooks/twilio-voice/route");
const { createSession } = await import("../src/lib/auth");
const { callTwiml, defaultMessage, MAX_CALL_MESSAGE, SECONDARY_MESSAGES } = await import("../src/lib/callScripts");

const REAL = "11111111-1111-4111-8111-111111111111";
const DEMO = "22222222-2222-4222-8222-222222222222";
const loginAs = (sidh_id: string, role: "admin" | "candidate" = "admin") => createSession({ profile_id: "x", sidh_id, role, company_id: null });

async function call(body: object = {}) {
  const request = new Request("http://localhost/", {
    method: "POST",
    body: JSON.stringify({ candidate_outcome_id: REAL, contact_type: "primary", ...body }),
  });
  const response = await POST(request);
  return { status: response.status, body: await response.json() };
}
const lastLog = () => database.tables.call_logs.at(-1) ?? assert.fail("nothing was logged");

beforeEach(async () => {
  for (const rows of Object.values(database.tables)) rows.length = 0;
  calls.length = 0;
  failure = null;
  refused = null;
  logs.length = 0;
  delete process.env.APP_BASE_URL;
  process.env.DEMO_MODE = "false";
  for (const [id, sidh_id, full_name] of [[REAL, "REG-1", "Smt. Asha Rao"], [DEMO, "DEMO-CANDIDATE", "Demo Person"]]) {
    database.tables.candidate_outcomes.push({ id, profile_id: id, profile: { sidh_id, full_name, primary_phone: "+919811111111", secondary_phone: "+919811111112" } });
    database.tables.candidate_profiles.push({ profile_id: id, consent_followup: true });
  }
  await loginAs("REV-1");
});

test("a custom message is sent as inline TwiML and kept in the call log", async () => {
  const reply = await call({ message: "  Your interview is on Monday.  " });
  assert.deepEqual([reply.status, reply.body.simulated], [200, false]);
  assert.equal(calls[0].twiml, '<Response><Pause length="1"/><Say language="en-IN">Your interview is on Monday.</Say></Response>');
  assert.equal(calls[0].url, undefined);
  assert.equal(lastLog().notes, "Live call to the number on record.\nMessage, English (India): Your interview is on Monday.");
});

test("Hindi is supported, and any other language is refused", async () => {
  await call({ message: "नमस्ते", language: "hi-IN" });
  assert.match(calls[0].twiml, /<Say language="hi-IN">नमस्ते<\/Say>/);
  for (const language of ["fr-FR", '"><Hangup/>', "toString", 5]) assert.equal((await call({ language })).status, 400);
  assert.equal(calls.length, 1);
});

test("special characters cannot break the XML or add a tag", async () => {
  const message = `Tom & "Jerry's" </Say><Dial>+919999999999</Dial><Say>`;
  await call({ message });
  assert.ok(calls[0].twiml.includes("Tom &amp; &quot;Jerry&#39;s&quot; &lt;/Say&gt;&lt;Dial&gt;+919999999999&lt;/Dial&gt;&lt;Say&gt;"));
  assert.deepEqual(calls[0].twiml.match(/<[^>]+>/g), ["<Response>", '<Pause length="1"/>', '<Say language="en-IN">', "</Say>", "</Response>"]);
  assert.ok(String(lastLog().notes).endsWith(message), "the log keeps the text as written");

  await call({ message: "one\u0000\u0008\uD800 two" });
  assert.match(calls[1].twiml, />one two</, "characters that XML forbids are removed");
});

test("the length limit is 500 characters after trimming", async () => {
  assert.equal((await call({ message: ` ${"a".repeat(MAX_CALL_MESSAGE)} ` })).status, 200);
  const long = await call({ message: "a".repeat(MAX_CALL_MESSAGE + 1) });
  assert.equal(long.status, 400);
  assert.match(long.body.error, /at most 500/);
  assert.equal((await call({ message: 5 })).status, 400);
  assert.equal(calls.length, 1);
  assert.ok(callTwiml('"'.repeat(MAX_CALL_MESSAGE), "en-IN").length <= 4000, "within Twilio's own limit");
});

test("an empty message falls back to the default, with only the first name", async () => {
  for (const message of [undefined, null, "", " \n "]) await call({ message });
  assert.equal(calls.length, 4);
  for (const { twiml } of calls) {
    assert.match(twiml, /Hello Asha\. This is an automated follow-up call from EquiSkill/);
    assert.doesNotMatch(twiml, /Rao|REG-1|9811/);
  }
  assert.match(defaultMessage({ name: null, sidhId: "REG-1" }, "en-IN"), /^Hello REG-1\./);
  for (const language of ["en-IN", "hi-IN"] as const) {
    assert.ok(defaultMessage({ name: "A".repeat(100), sidhId: "REG-1" }, language).length <= MAX_CALL_MESSAGE);
  }
});

test("a secondary contact hears only the standard message", async () => {
  await call({ contact_type: "secondary", language: "hi-IN" });
  assert.ok(calls[0].twiml.includes(SECONDARY_MESSAGES["hi-IN"]));
  assert.doesNotMatch(calls[0].twiml, /Asha|प्रशिक्षण|रोज़गार/);
  assert.equal((await call({ contact_type: "secondary", message: "Asha got a job" })).status, 400);
  assert.equal(calls.length, 1);
});

test("demo mode: sample people never cause a real call, and the old demo reviewer is locked out", async () => {
  process.env.DEMO_MODE = "true";
  const sample = await call({ candidate_outcome_id: DEMO, message: "Hi" });
  const redirected = await call({ candidate_outcome_id: DEMO, override_phone: "+919876543210" });
  for (const reply of [sample, redirected]) assert.deepEqual([reply.status, reply.body.simulated], [200, true]);
  assert.equal((await call({ override_phone: "+15551234567" })).status, 400);
  assert.equal(calls.length, 0);
  assert.match(String(lastLog().notes), /^SIMULATED: .*\nMessage, English \(India\): Hello Demo/);

  await loginAs("DEMO-ADMIN");
  assert.equal((await call({ override_phone: "+919876543210" })).status, 401, "a session from before the removal is dead");
  assert.equal(calls.length, 0);

  await loginAs("REV-1");
  assert.equal((await call()).body.simulated, false, "a real reviewer can still call a real person");
});

test("a failed call keeps its message, and no consent or no reviewer means no call", async () => {
  failure = new Error("unverified number");
  assert.equal((await call({ message: "Hi" })).status, 502);
  assert.equal(lastLog().notes, "Call failed: unverified number\nMessage, English (India): Hi");
  failure = null;
  database.tables.candidate_profiles[0].consent_followup = false;
  assert.equal((await call()).status, 409);
  await loginAs("REG-1", "candidate");
  assert.equal((await call()).status, 403);
  assert.equal(calls.length, 0);
  assert.equal(network.mock.callCount(), 0);
});

test("with a public address, only parameters a trial account allows are sent", async () => {
  process.env.APP_BASE_URL = "https://equiskill.example";
  await call({ message: `Tom & "Jerry" <Hangup/>\nसोमवार`, language: "hi-IN" });
  assert.deepEqual(Object.keys(calls[0]).sort(), ["from", "statusCallback", "to", "url"]);
  assert.match(calls[0].url, /^https:\/\/equiskill\.example\/api\/webhooks\/twilio-voice\?id=/);
  assert.doesNotMatch(decodeURIComponent(calls[0].url), /Tom|9811/, "no message or number in the address");

  for (const [method, handler] of [["GET", voice.GET], ["POST", voice.POST]] as const) {
    const response = await handler(new Request(calls[0].url, { method }));
    assert.match(response.headers.get("content-type") ?? "", /^text\/xml/);
    assert.equal(
      await response.text(),
      '<Response><Pause length="1"/><Say language="hi-IN">Tom &amp; &quot;Jerry&quot; &lt;Hangup/&gt;\nसोमवार</Say></Response>',
    );
  }
});

test("the message address works only when signed, and only for an hour", async () => {
  process.env.APP_BASE_URL = "https://equiskill.example";
  await call({ message: "Hi" });
  const get = async (change: (url: URL) => void) => {
    const url = new URL(calls[0].url);
    change(url);
    return (await voice.GET(new Request(url))).status;
  };
  assert.equal(await get(() => {}), 200);
  assert.equal(await get((url) => url.searchParams.delete("sig")), 403);
  assert.equal(await get((url) => url.searchParams.set("sig", "x".repeat(43))), 403);
  assert.equal(await get((url) => url.searchParams.set("id", REAL)), 403, "a signature fits one call only");
  lastLog().created_at = new Date(Date.now() - 61 * 60 * 1000).toISOString();
  assert.equal(await get(() => {}), 404);
});

test("a refused StatusCallback is dropped, and a refusal is logged with Twilio's code and link", async () => {
  process.env.APP_BASE_URL = "https://equiskill.example";
  refused = "statusCallback";
  assert.equal((await call({ message: "Hi" })).status, 200);
  assert.deepEqual(Object.keys(calls[0]).sort(), ["from", "to", "url"]);

  refused = "url";
  logs.length = 0;
  const reply = await call({ message: "Hi" });
  assert.equal(reply.status, 502);
  assert.match(reply.body.error, /disallowed parameters provided \(Twilio code 21000\)/);
  assert.match(logs.at(-1) ?? "", /"message":"Invalid or disallowed.*"code":21000,"more_info":"https:\/\/www\.twilio\.com\/docs\/errors\/21000"/);
  assert.doesNotMatch(logs.join(), /9811111111|"Hi"/);

  refused = null;
  failure = Object.assign(new Error("The number +919811111111 is unverified."), { status: 400, code: 21219 });
  logs.length = 0;
  await call();
  assert.equal(logs.length, 1, "other errors are not retried");
  assert.match(logs[0], /The number \(number\) is unverified.*21219/);
});
