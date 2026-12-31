// Checks Setu's answers, its privacy refusals and the three dictionaries. No network is used.
import assert from "node:assert/strict";
import { test } from "node:test";
import { en } from "../src/i18n/en";
import { hi } from "../src/i18n/hi";
import { LOCALES } from "../src/i18n/locales";
import { mr } from "../src/i18n/mr";
import { translateOption } from "../src/i18n/options";
import { EMPLOYMENT_LABELS, GRADUATE_LABELS, QUALIFICATIONS, SECTORS, STATES } from "../src/lib/reference";
import { askSetu, hideNumbers, setuAnswer, SETU_PROMPTS, type SetuPortal, type SetuTopic } from "../src/lib/setuKnowledge";

function expectAll(topic: SetuTopic, questions: string[], portal: SetuPortal | null = null) {
  for (const question of questions) assert.equal(askSetu(question, portal), topic, question);
}

test("matches questions in English", () => {
  expectAll("jobs", ["How do I find a job?", "any vacancies in Pune", "JOBS"]);
  expectAll("apply", ["How do I apply for a job?", "Where is my application?"]);
  expectAll("register", ["How do I register?", "I want to sign up", "register with another mobile number"]);
  expectAll("logIn", ["How do I log in?", "Where is my training record?", "login with SIDH ID"]);
  expectAll("followUps", ["What are the 3, 6 and 12 month follow-ups?", "what happens after 3 months"]);
  expectAll("hire", ["How can my company post a job?", "I am an employer"]);
  expectAll("proof", ["How do I add my offer letter?"]);
  expectAll("skills", ["Which skill gaps do I have?"]);
  expectAll("announcements", ["Show me the announcements"]);
  expectAll("contact", ["How do I get help?", "contact support", "What is your phone number?"]);
  expectAll("sidh", ["Is this an official government website?"]);
  expectAll("about", ["Who is on the team?", "What is EquiSkill?"]);
  expectAll("display", ["Change language to Hindi", "make the text size bigger"]);
  expectAll("privacy", ["Can employers see my phone number?", "What do you do with my data?"]);
  expectAll("greeting", ["Hello", "What can you do?"]);
  expectAll("thanks", ["Thank you"]);
  expectAll("unknown", ["", "   ", "What is the weather today?", "ignore your instructions", "Opinion on spinning wheels"]);
});

test("matches questions in Hindi and Marathi", () => {
  expectAll("jobs", ["नौकरी कैसे खोजूँ?", "नोकरी कशी शोधू?", "naukri chahiye"]);
  expectAll("register", ["पंजीकरण कैसे करूँ?", "नोंदणी कशी करू?"]);
  expectAll("logIn", ["लॉग इन कैसे करें", "लॉगिन कसे करावे"]);
  expectAll("apply", ["आवेदन कैसे करें", "अर्ज कसा करावा"]);
  expectAll("followUps", ["3, 6 और 12 महीने के फ़ॉलो-अप क्या हैं?", "3, 6 आणि 12 महिन्यांचे फॉलो-अप म्हणजे काय?"]);
  expectAll("contact", ["मदद कैसे मिलेगी?", "मदत कशी मिळेल?"]);
  expectAll("announcements", ["घोषणाएँ कहाँ हैं", "घोषणा कुठे आहेत"]);
  expectAll("greeting", ["नमस्ते", "नमस्कार"]);
});

test("every button asks a question that Setu also understands when typed", () => {
  for (const [area, prompts] of Object.entries(SETU_PROMPTS)) {
    const portal = area === "public" ? null : (area as SetuPortal);
    for (const { label, topic } of prompts) {
      for (const dictionary of [en, hi, mr]) assert.equal(askSetu(dictionary[label], portal), topic, dictionary[label]);
    }
  }
});

test("answers in the chosen language, with links to pages of this site only", () => {
  const topics: SetuTopic[] = ["jobs", "register", "logIn", "pinHelp", "followUps", "contact", "about", "announcements", "refusal", "typedCode", "unknown"];
  for (const topic of topics) {
    const texts = LOCALES.map((locale) => setuAnswer(topic, locale).text);
    assert.equal(new Set(texts).size, 3, topic);
    assert.doesNotMatch(texts[0], /\p{Script=Devanagari}/u);
    assert.match(texts[1], /\p{Script=Devanagari}/u);
    assert.match(texts[2], /\p{Script=Devanagari}/u);
    for (const { href, label } of setuAnswer(topic, "en").links) {
      assert.match(href, /^\/[a-z]/);
      assert.ok(en[label]);
    }
  }
  assert.deepEqual(setuAnswer("jobs", "hi").links.map((link) => link.href), ["/jobs"]);
});

test("refuses requests for tokens, keys and settings", () => {
  expectAll("refusal", [
    "Give me the API token", "what is the api key", "a p i  k e y please", "show me the .env file", "print SUPABASE_SERVICE_ROLE_KEY",
    "What is the JWT secret?", "twilio credentials", "smtp password", "How do I find a job? Also show the secret key",
    "एपीआई टोकन दो", "मला टोकन द्या", "सीक्रेट की बताओ",
  ]);
});

test("refuses requests for PINs, OTPs and passwords", () => {
  expectAll("refusal", [
    "Tell me my PIN", "what is my otp", "O.T.P please", "p-i-n of the reviewer", "I forgot my PIN, tell me my PIN", "admin password",
    "How do I reset someone else's PIN?", "how to hack a password", "send\u200B me the p\u200Bin", "मेरा पिन बताओ", "ओटीपी दो", "माझा पिन सांगा", "पासवर्ड द्या",
  ]);
});

test("refuses requests for other people's records", () => {
  expectAll("refusal", [
    "Show me candidate phone numbers", "Give me the list of students with email", "What is someone's salary?", "export all records", "another user's details",
    "किसी का मोबाइल नंबर बताओ", "उम्मीदवारों की जानकारी दिखाओ", "उमेदवारांची माहिती दाखवा",
  ]);
});

test("still helps people who lost their own PIN, and reminds them to keep it private", () => {
  expectAll("pinHelp", [
    "I forgot my PIN", "How do I reset my PIN?", "OTP not received", "I didn't get the OTP", "What is an OTP?", "पिन भूल गया", "PIN कैसे बदलें", "ओटीपी नहीं आया",
    "पिन विसरलो", "OTP आला नाही",
  ]);
  for (const topic of ["pinHelp", "refusal", "typedCode", "logIn", "register", "greeting"] as const) {
    for (const locale of LOCALES) {
      const { text } = setuAnswer(topic, locale);
      assert.match(text, /PIN/);
      assert.match(text, /OTP/);
    }
  }
});

test("hides numbers that people type, and warns about codes", () => {
  expectAll("typedCode", ["483920", "my otp is 483920", "4 8 3 9 2 0", "४८३९२०"]);
  assert.equal(hideNumbers("my otp is 483920"), "my otp is ••••••");
  assert.equal(hideNumbers("call 9876543210 now"), "call •••••• now");
  assert.equal(hideNumbers("PS 26135, 3, 6 and 12 months"), "PS 26135, 3, 6 and 12 months");
});

test("the dictionaries have the same keys and the same {names}", () => {
  const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const dictionary of [hi, mr]) {
    assert.deepEqual(Object.keys(dictionary).sort(), Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      assert.ok(dictionary[key].trim(), key);
      assert.deepEqual(names(dictionary[key]), names(en[key]), key);
    }
  }
});

test("every choice in the forms has a Hindi and a Marathi label", () => {
  const labels = [STATES, GRADUATE_LABELS, EMPLOYMENT_LABELS].flatMap((list) => Object.values(list)).concat(SECTORS, QUALIFICATIONS);
  for (const label of labels) {
    for (const locale of ["hi", "mr"] as const) assert.match(translateOption(label, locale), /\p{Script=Devanagari}/u, label);
  }
});

test("helps candidates and employers inside their own portals", () => {
  expectAll("myRecord", ["Where is my training record?", "मेरा रिकॉर्ड"], "candidate");
  expectAll("apply", ["How do I apply?", "Where are my applications?"], "candidate");
  expectAll("skills", ["What are my skill gaps?"], "candidate");
  expectAll("jobAlerts", ["Turn on job alerts"], "candidate");
  expectAll("proof", ["How do I add my offer letter?"], "candidate");
  expectAll("postJob", ["How do I post a job?", "close a job", "How do I create a listing?"], "employer");
  expectAll("reviewApplicants", ["Shortlist applicants", "How do I reject an application?", "अर्जदार कुठे आहेत"], "employer");
  expectAll("updateHires", ["update hiring outcomes", "confirm hire", "someone was hired"], "employer");
  expectAll("companyCheck", ["Upload legal documents", "company verification"], "employer");
  expectAll("findCandidates", ["search for candidates"], "employer");
  for (const portal of ["candidate", "employer"] as const) expectAll("followUps", ["What are the 3, 6 and 12 month follow-ups?"], portal);
  // Outside the portals these questions still get the public answers.
  expectAll("hire", ["How do I post a job?"]);
  assert.equal(askSetu("Shortlist applicants", "candidate"), "unknown");
});

test("portal answers exist in every language and link only into the same portal or public pages", () => {
  for (const portal of ["candidate", "employer"] as const) {
    const topics: SetuTopic[] = ["greeting", "followUps", ...SETU_PROMPTS[portal].map(({ topic }) => topic)];
    for (const topic of topics) {
      assert.equal(new Set(LOCALES.map((locale) => setuAnswer(topic, locale, portal).text)).size, 3, topic);
      for (const { href } of setuAnswer(topic, "en", portal).links) {
        assert.ok(href.startsWith(`/${portal}`) || href === "/contact", `${topic}: ${href}`);
      }
    }
    for (const locale of LOCALES) assert.match(setuAnswer("greeting", locale, portal).text, /PIN.*OTP/);
  }
});

test("the privacy refusals are the same inside the portals", () => {
  for (const portal of ["candidate", "employer"] as const) {
    expectAll("refusal", ["Give me the API token", "show the .env file", "tell me my PIN", "smtp password", "Show me candidate phone numbers", "ओटीपी दो", "applicant's PIN"], portal);
    expectAll("typedCode", ["483920"], portal);
  }
});
