import type { Locale } from "../i18n/locales";
import { escapeMarkup } from "./escape";
import type { Email } from "./mailer";

// The words of every email. Nothing here sends anything.

export type OtpPurpose = "login" | "reset" | "register";

const FOOTER: Record<Locale, string> = {
  en: "EquiSkill is a student project. It is not an official government website, and is not connected to Skill India Digital Hub.",
  hi: "EquiSkill एक छात्र परियोजना है। यह आधिकारिक सरकारी वेबसाइट नहीं है, और स्किल इंडिया डिजिटल हब से जुड़ी नहीं है।",
  mr: "EquiSkill हा विद्यार्थी प्रकल्प आहे. ही अधिकृत सरकारी वेबसाइट नाही, आणि ती स्किल इंडिया डिजिटल हबशी जोडलेली नाही.",
};

// Arial has no Devanagari letters, so the fonts that Windows and Android use for them come next.
const FONTS = "Arial,'Nirmala UI','Noto Sans Devanagari',Mangal,sans-serif";

/** Tables and inline styles, because mail apps ignore most other CSS. */
const layout = (body: string, locale: Locale) => `<!DOCTYPE html>
<html lang="${locale}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:16px;background:#f3f5f9;font-family:${FONTS};font-size:16px;line-height:1.5;color:#1a1a1a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #8a92a3">
<tr><td style="background:#0b2a5b;color:#ffffff;padding:16px 24px;font-size:22px;font-weight:bold;border-bottom:4px solid #f58220">EquiSkill</td></tr>
<tr><td style="padding:24px">${body}</td></tr>
<tr><td style="background:#f3f5f9;color:#4a5160;padding:16px 24px;font-size:13px;border-top:1px solid #8a92a3">${FOOTER[locale]}</td></tr>
</table>
</body>
</html>`;

const paragraph = (text: string) => `<p style="margin:0 0 16px">${escapeMarkup(text)}</p>`;
const box = (label: string, value: string) =>
  `<p style="margin:0 0 16px;padding:12px;border:2px solid #0b4aa2;text-align:center">${escapeMarkup(label)}<br><strong style="font-size:26px;letter-spacing:3px">${escapeMarkup(value)}</strong></p>`;

interface OtpWords {
  hello: string;
  purposes: Record<OtpPurpose, { subject: string; intro: string }>;
  expiry: (minutes: number) => string;
  safety: string;
  ignore: string;
}

const OTP_TEXT: Record<Locale, OtpWords> = {
  en: {
    hello: "Hello,",
    purposes: {
      login: { subject: "Your EquiSkill login OTP", intro: "Use this OTP to log in to EquiSkill." },
      reset: { subject: "Your EquiSkill PIN reset OTP", intro: "Use this OTP to set a new EquiSkill login PIN." },
      register: { subject: "Your EquiSkill email verification OTP", intro: "Use this OTP to confirm your email and finish registering with EquiSkill." },
    },
    expiry: (minutes) => `It expires in ${minutes} minutes.`,
    safety: "Do not share it with anyone. EquiSkill never asks for it by phone or message.",
    ignore: "If you did not ask for this, ignore this email.",
  },
  hi: {
    hello: "नमस्ते,",
    purposes: {
      login: { subject: "आपका EquiSkill लॉग इन OTP", intro: "EquiSkill में लॉग इन करने के लिए इस OTP का उपयोग करें।" },
      reset: { subject: "आपका EquiSkill PIN बदलने का OTP", intro: "EquiSkill का नया लॉग इन PIN बनाने के लिए इस OTP का उपयोग करें।" },
      register: { subject: "आपका EquiSkill ईमेल सत्यापन OTP", intro: "अपने ईमेल की पुष्टि करने और EquiSkill पर पंजीकरण पूरा करने के लिए इस OTP का उपयोग करें।" },
    },
    expiry: (minutes) => `यह OTP ${minutes} मिनट तक ही काम करेगा।`,
    safety: "इसे किसी को न बताएँ। EquiSkill फ़ोन या संदेश पर कभी OTP नहीं माँगता।",
    ignore: "अगर आपने यह OTP नहीं मँगाया है, तो इस ईमेल पर ध्यान न दें।",
  },
  mr: {
    hello: "नमस्कार,",
    purposes: {
      login: { subject: "तुमचा EquiSkill लॉग इन OTP", intro: "EquiSkill मध्ये लॉग इन करण्यासाठी हा OTP वापरा." },
      reset: { subject: "तुमचा EquiSkill PIN बदलण्याचा OTP", intro: "EquiSkill चा नवा लॉग इन PIN तयार करण्यासाठी हा OTP वापरा." },
      register: { subject: "तुमचा EquiSkill ईमेल पडताळणी OTP", intro: "तुमच्या ईमेलची खात्री करण्यासाठी आणि EquiSkill वरील नोंदणी पूर्ण करण्यासाठी हा OTP वापरा." },
    },
    expiry: (minutes) => `हा OTP फक्त ${minutes} मिनिटे चालेल.`,
    safety: "तो कोणालाही सांगू नका. EquiSkill फोनवर किंवा संदेशातून कधीही OTP मागत नाही.",
    ignore: "तुम्ही हा OTP मागवला नसेल, तर या ईमेलकडे दुर्लक्ष करा.",
  },
};

/** The word OTP and its digits are written the same way in every language. */
export function otpEmail(code: string, purpose: OtpPurpose, minutes: number, locale: Locale): Email {
  const { hello, purposes, expiry, safety, ignore } = OTP_TEXT[locale];
  const { subject, intro } = purposes[purpose];
  const rules = `${expiry(minutes)} ${safety}`;
  return {
    subject,
    text: [hello, intro, `OTP: ${code}`, rules, ignore, `--\n${FOOTER[locale]}`].join("\n\n"),
    html: layout(paragraph(hello) + paragraph(intro) + box("OTP", code) + paragraph(rules) + paragraph(ignore), locale),
  };
}

type NewRole = "candidate" | "employer";
interface WelcomeWords {
  subject: string;
  hello: (name: string) => string;
  intro: Record<NewRole, string>;
  idLabel: string;
  idHelp: string;
  next: string;
  steps: Record<NewRole, string[]>;
  logIn: string;
  safety: string;
}

const WELCOME_TEXT: Record<Locale, WelcomeWords> = {
  en: {
    subject: "Welcome to EquiSkill",
    hello: (name) => `Dear ${name},`,
    intro: {
      candidate: "Welcome to EquiSkill. You are registered as a candidate.",
      employer: "Welcome to EquiSkill. You are registered as an employer.",
    },
    idLabel: "Your registration ID",
    idHelp: "Keep this ID. Enter it wherever EquiSkill asks for a SIDH ID. It works only on EquiSkill, not on the government's Skill India Digital Hub.",
    next: "What to do next",
    steps: {
      candidate: [
        "Log in with your registration ID or mobile number, and the 6-digit PIN you chose. If you forget the PIN, you can set a new one on the login page.",
        "Complete your profile and add your skills and certificates.",
        "Turn on job alerts to see new jobs that suit you.",
        "Look at your job matches, and at courses for skills you do not have yet.",
      ],
      employer: [
        "Log in with your registration ID or mobile number, and the 6-digit PIN you chose.",
        "Open Company verification and upload your legal documents.",
        "Wait for a reviewer to approve your company.",
        "Once approved, post jobs and courses, and search for candidates.",
      ],
    },
    logIn: "Log in to EquiSkill",
    safety: "Never share your PIN or an OTP. EquiSkill never asks for them by email or phone.",
  },
  hi: {
    subject: "EquiSkill में आपका स्वागत है",
    hello: (name) => `नमस्ते ${name},`,
    intro: {
      candidate: "EquiSkill में आपका स्वागत है। आपका पंजीकरण उम्मीदवार के रूप में हो गया है।",
      employer: "EquiSkill में आपका स्वागत है। आपका पंजीकरण नियोक्ता के रूप में हो गया है।",
    },
    idLabel: "आपकी पंजीकरण ID",
    idHelp: "यह ID सँभालकर रखें। EquiSkill में जहाँ भी SIDH ID माँगी जाए, वहाँ इसे लिखें। यह केवल EquiSkill पर काम करती है, सरकार के स्किल इंडिया डिजिटल हब पर नहीं।",
    next: "आगे क्या करें",
    steps: {
      candidate: [
        "अपनी पंजीकरण ID या मोबाइल नंबर और अपने चुने हुए 6 अंकों के PIN से लॉग इन करें। PIN भूल जाएँ तो लॉग इन पेज पर नया PIN बना सकते हैं।",
        "अपनी प्रोफ़ाइल पूरी करें और अपने कौशल और प्रमाणपत्र जोड़ें।",
        "अपने लिए उपयुक्त नई नौकरियाँ देखने के लिए जॉब अलर्ट चालू करें।",
        "अपने कौशल से मेल खाती नौकरियाँ देखें, और उन कौशलों के कोर्स भी जो अभी आपके पास नहीं हैं।",
      ],
      employer: [
        "अपनी पंजीकरण ID या मोबाइल नंबर और अपने चुने हुए 6 अंकों के PIN से लॉग इन करें।",
        "कंपनी सत्यापन खोलें और अपने कानूनी दस्तावेज़ अपलोड करें।",
        "समीक्षक की मंज़ूरी का इंतज़ार करें।",
        "मंज़ूरी के बाद नौकरियाँ और कोर्स डालें, और उम्मीदवार खोजें।",
      ],
    },
    logIn: "EquiSkill में लॉग इन करें",
    safety: "अपना PIN या OTP किसी को न बताएँ। EquiSkill ईमेल या फ़ोन पर इन्हें कभी नहीं माँगता।",
  },
  mr: {
    subject: "EquiSkill मध्ये तुमचे स्वागत आहे",
    hello: (name) => `नमस्कार ${name},`,
    intro: {
      candidate: "EquiSkill मध्ये तुमचे स्वागत आहे. तुमची नोंदणी उमेदवार म्हणून झाली आहे.",
      employer: "EquiSkill मध्ये तुमचे स्वागत आहे. तुमची नोंदणी नियोक्ता म्हणून झाली आहे.",
    },
    idLabel: "तुमचा नोंदणी ID",
    idHelp: "हा ID जपून ठेवा. EquiSkill मध्ये जिथे SIDH ID मागितला जाईल, तिथे हा लिहा. तो फक्त EquiSkill वर चालतो, सरकारच्या स्किल इंडिया डिजिटल हबवर नाही.",
    next: "पुढे काय करायचे",
    steps: {
      candidate: [
        "तुमचा नोंदणी ID किंवा मोबाईल नंबर आणि तुम्ही निवडलेला 6 अंकी PIN वापरून लॉग इन करा. PIN विसरलात तर लॉग इन पानावर नवा PIN तयार करू शकता.",
        "तुमची प्रोफाइल पूर्ण करा आणि तुमची कौशल्ये आणि प्रमाणपत्रे जोडा.",
        "तुमच्यासाठी योग्य नव्या नोकऱ्या पाहण्यासाठी जॉब अलर्ट सुरू करा.",
        "तुमच्या कौशल्यांशी जुळणाऱ्या नोकऱ्या पहा, आणि तुमच्याकडे अजून नसलेल्या कौशल्यांचे अभ्यासक्रमही पहा.",
      ],
      employer: [
        "तुमचा नोंदणी ID किंवा मोबाईल नंबर आणि तुम्ही निवडलेला 6 अंकी PIN वापरून लॉग इन करा.",
        "कंपनी पडताळणी उघडा आणि तुमची कायदेशीर कागदपत्रे अपलोड करा.",
        "परीक्षकाच्या मंजुरीची वाट पहा.",
        "मंजुरीनंतर नोकऱ्या आणि अभ्यासक्रम द्या, आणि उमेदवार शोधा.",
      ],
    },
    logIn: "EquiSkill मध्ये लॉग इन करा",
    safety: "तुमचा PIN किंवा OTP कोणालाही सांगू नका. EquiSkill ईमेलवर किंवा फोनवर ते कधीही मागत नाही.",
  },
};

export function welcomeEmail(person: { name: string; loginId: string; role: NewRole; loginUrl: string | null }, locale: Locale): Email {
  const { name, loginId, role, loginUrl } = person;
  const words = WELCOME_TEXT[locale];
  const hello = words.hello(name);
  const intro = words.intro[role];
  const steps = words.steps[role];
  return {
    subject: words.subject,
    text: [
      hello, intro, `${words.idLabel}: ${loginId}`, words.idHelp, `${words.next}:\n${steps.map((step, i) => `${i + 1}. ${step}`).join("\n")}`,
      ...(loginUrl ? [`${words.logIn}: ${loginUrl}`] : []), words.safety, `--\n${FOOTER[locale]}`,
    ].join("\n\n"),
    html: layout(
      paragraph(hello) + paragraph(intro) + box(words.idLabel, loginId) + paragraph(words.idHelp) +
      `<h1 style="margin:0 0 8px;font-size:18px">${words.next}</h1><ol style="margin:0 0 16px;padding-left:24px">${steps.map((step) => `<li style="margin-bottom:6px">${escapeMarkup(step)}</li>`).join("")}</ol>` +
      (loginUrl ? `<p style="margin:0 0 16px"><a href="${escapeMarkup(loginUrl)}" style="display:inline-block;background:#f97316;color:#0b2a5b;padding:12px 24px;font-weight:bold;text-decoration:none;border-radius:22px">${words.logIn}</a></p>` : "") +
      paragraph(words.safety),
      locale,
    ),
  };
}
