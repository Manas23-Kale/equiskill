// The words of the OTP emails in each language, and how a language is chosen. Nothing is sent.
import assert from "node:assert/strict";
import { test } from "node:test";
import { authMessage } from "../src/i18n/authMessages";
import { LOCALES, toLocale } from "../src/i18n/locales";
import { otpEmail, welcomeEmail, type OtpPurpose } from "../src/lib/emails";

const PURPOSES: OtpPurpose[] = ["login", "reset", "register"];
const EXPECTED = {
  en: { subject: "Your EquiSkill login OTP", expiry: "It expires in 5 minutes.", safety: "Do not share it with anyone." },
  hi: { subject: "आपका EquiSkill लॉग इन OTP", expiry: "यह OTP 5 मिनट तक ही काम करेगा।", safety: "इसे किसी को न बताएँ।" },
  mr: { subject: "तुमचा EquiSkill लॉग इन OTP", expiry: "हा OTP फक्त 5 मिनिटे चालेल.", safety: "तो कोणालाही सांगू नका." },
};

test("only en, hi and mr are accepted, and anything else is English", () => {
  for (const locale of LOCALES) assert.equal(toLocale(locale), locale);
  for (const value of [undefined, null, "", "fr", "EN", "hi ", "mr-IN", "constructor", 0, true, ["hi"], {}]) assert.equal(toLocale(value), "en");
});

for (const locale of LOCALES) {
  test(`${locale}: subject, HTML and plain text`, () => {
    const { subject, expiry, safety } = EXPECTED[locale];
    assert.equal(otpEmail("048213", "login", 5, locale).subject, subject);
    for (const purpose of PURPOSES) {
      const email = otpEmail("048213", purpose, 5, locale);
      assert.match(email.subject, /EquiSkill.*OTP/);
      assert.ok(!email.subject.includes("048213"), "a locked phone shows subjects, so the code is not in it");
      for (const part of [email.text, email.html]) {
        for (const words of ["048213", expiry, safety]) assert.ok(part.includes(words), words);
        assert.doesNotMatch(part, /[०-९]|undefined|\{\w+\}/, "standard numerals, nothing left unfilled");
      }
      assert.match(email.text, /^OTP: 048213$/m);
      assert.ok(email.html.includes(`<html lang="${locale}">`) && email.html.includes('<meta charset="utf-8">'));
      if (locale === "en") assert.doesNotMatch(email.subject + email.text, /[\u0900-\u097F]/);
    }
    assert.equal(new Set(PURPOSES.map((purpose) => otpEmail("048213", purpose, 5, locale).subject)).size, 3);
  });
}

test("messages keep their numbers in every language", () => {
  for (const locale of LOCALES) {
    for (const key of ["waitSeconds", "waitMinutes", "waitHours"] as const) assert.match(authMessage(locale, key, 42), /\b42\b/);
  }
  assert.equal(authMessage("en", "waitSeconds", 42), "Too many requests. Try again in 42 seconds.");
});

const WELCOME = {
  en: { subject: "Welcome to EquiSkill", label: "Your registration ID", safety: "Never share your PIN or an OTP." },
  hi: { subject: "EquiSkill में आपका स्वागत है", label: "आपकी पंजीकरण ID", safety: "अपना PIN या OTP किसी को न बताएँ।" },
  mr: { subject: "EquiSkill मध्ये तुमचे स्वागत आहे", label: "तुमचा नोंदणी ID", safety: "तुमचा PIN किंवा OTP कोणालाही सांगू नका." },
};
const person = { name: "Asha <b>K</b>", loginId: "REG-0123456789", loginUrl: "https://equiskill.example/login?role=candidate" };

for (const locale of LOCALES) {
  test(`${locale}: welcome email, HTML and plain text, for both roles`, () => {
    const { subject, label, safety } = WELCOME[locale];
    const emails = (["candidate", "employer"] as const).map((role) => welcomeEmail({ ...person, role }, locale));
    assert.notEqual(emails[0].text, emails[1].text);
    for (const email of emails) {
      assert.equal(email.subject, subject);
      for (const part of [email.text, email.html]) {
        for (const words of ["REG-0123456789", label, safety, "https://equiskill.example/login"]) assert.ok(part.includes(words), words);
        assert.doesNotMatch(part, /[०-९]|undefined|\{\w+\}/);
      }
      assert.ok(email.html.includes(`<html lang="${locale}">`) && email.html.includes('<meta charset="utf-8">'));
      assert.ok(!email.html.includes("<b>K"), "names are escaped");
      if (locale === "en") assert.doesNotMatch(email.subject + email.text, /[\u0900-\u097F]/);
    }
    assert.doesNotMatch(welcomeEmail({ ...person, role: "candidate", loginUrl: null }, locale).html, /href=/);
  });
}

test("an unknown language gives the English welcome email", () => {
  for (const value of [undefined, "fr", "HI", {}]) assert.equal(welcomeEmail({ ...person, role: "candidate" }, toLocale(value)).subject, "Welcome to EquiSkill");
});
