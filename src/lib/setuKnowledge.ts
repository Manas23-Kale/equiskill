import type { TKey } from "@/i18n/en";
import type { Locale } from "@/i18n/locales";

/**
 * Setu's fixed answers. Nothing here calls a server or an outside service, and Setu has no access to records or settings,
 * so it cannot give any away. The refusals exist to say so plainly, and to remind people to keep PINs and OTPs private.
 */

/** The portals that have Setu. Reviewers do not. */
export type SetuPortal = "candidate" | "employer";

type Answer = Record<Locale, string>;
interface SetuLink {
  href: string;
  label: TKey;
}
interface Topic {
  /** Words and phrases, in lower case. English ones match whole words. Hindi and Marathi ones match the start of a word. */
  words: string[];
  answer: Answer;
  links?: SetuLink[];
  /** A topic that is only offered inside this portal. */
  portal?: SetuPortal;
  /** What changes for people who are already in a portal. */
  inPortal?: Partial<Record<SetuPortal, { answer?: Answer; links: SetuLink[] }>>;
}

const JOBS = { href: "/jobs", label: "nav.jobs" } as const;
const LOG_IN = { href: "/login", label: "logIn" } as const;
const REGISTER = { href: "/register", label: "register" } as const;
const ABOUT = { href: "/about", label: "nav.about" } as const;
const CONTACT = { href: "/contact", label: "nav.contact" } as const;
const ANNOUNCEMENTS = { href: "/announcements", label: "ann.title" } as const;
const PRIVACY = { href: "/policies#privacy", label: "footer.privacy" } as const;

const MY_RECORD = { href: "/candidate", label: "cp.record" } as const;
const FIND_JOBS = { href: "/candidate/jobs", label: "cp.jobs" } as const;
const MATCHES = { href: "/candidate/matches", label: "cp.matches" } as const;
const MY_APPLICATIONS = { href: "/candidate/applications", label: "cp.applications" } as const;
const MY_SKILLS = { href: "/candidate/profile", label: "cp.profile" } as const;
const SKILL_GAPS = { href: "/candidate/skills", label: "cp.skills" } as const;
const HIRES = { href: "/employer", label: "ep.company" } as const;
const APPLICANTS = { href: "/employer/applicants", label: "ep.applicants" } as const;
const FIND_CANDIDATES = { href: "/employer/candidates", label: "ep.candidates" } as const;
const VERIFICATION = { href: "/employer/verification", label: "ep.verification" } as const;

const TOPICS = {
  // Chosen by the checks in askSetu, never by their words.
  refusal: {
    words: [],
    answer: {
      en: "I cannot help with that. I do not have PINs, OTPs, passwords, keys, settings or anyone's personal records, and I cannot look them up. Never share your PIN or an OTP with anyone, even someone who says they are from EquiSkill. If you forgot your PIN, set a new one from the Log in page.",
      hi: "मैं इसमें मदद नहीं कर सकता। मेरे पास PIN, OTP, पासवर्ड, कुंजियाँ, सेटिंग या किसी का निजी रिकॉर्ड नहीं है, और मैं इन्हें खोज भी नहीं सकता। अपना PIN या OTP किसी को न बताएँ, चाहे वह खुद को EquiSkill से बताए। PIN भूल गए हैं तो लॉग इन पेज से नया PIN बनाएँ।",
      mr: "मी यात मदत करू शकत नाही. माझ्याकडे PIN, OTP, पासवर्ड, की, सेटिंग किंवा कोणाचीही वैयक्तिक नोंद नाही, आणि मी ती शोधूही शकत नाही. तुमचा PIN किंवा OTP कोणालाही सांगू नका, ती व्यक्ती EquiSkill मधून असल्याचे सांगत असली तरीही. PIN विसरला असाल तर लॉग इन पानावरून नवा PIN तयार करा.",
    },
    links: [LOG_IN, PRIVACY],
  },
  typedCode: {
    words: [],
    answer: {
      en: "That looks like a PIN or an OTP, so I have hidden it. It was not sent anywhere. Never share your PIN or an OTP with anyone. Type them only in the boxes on the Log in and Register pages.",
      hi: "यह PIN या OTP जैसा लगता है, इसलिए मैंने इसे छिपा दिया है। इसे कहीं भेजा नहीं गया है। अपना PIN या OTP किसी को न बताएँ। इन्हें केवल लॉग इन और पंजीकरण पेज के बॉक्स में डालें।",
      mr: "हा PIN किंवा OTP वाटतो, म्हणून मी तो लपवला आहे. तो कुठेही पाठवलेला नाही. तुमचा PIN किंवा OTP कोणालाही सांगू नका. तो फक्त लॉग इन आणि नोंदणी पानांवरील रकान्यांतच टाका.",
    },
    links: [LOG_IN],
  },
  pinHelp: {
    words: [],
    answer: {
      en: "On the Log in page, choose your role, then select \"Forgot your PIN, or never set one?\". An OTP goes to your registered email or mobile number, and you can then choose a new PIN. If the OTP does not arrive, check your spam folder, wait for the timer to end and select \"Resend OTP\". Never share your PIN or an OTP with anyone.",
      hi: "लॉग इन पेज पर अपनी भूमिका चुनें, फिर \"PIN भूल गए, या कभी बनाया नहीं?\" चुनें। OTP आपके पंजीकृत ईमेल या मोबाइल नंबर पर आएगा, उसके बाद आप नया PIN चुन सकते हैं। OTP न आए तो स्पैम फ़ोल्डर देखें, समय पूरा होने दें और \"OTP फिर भेजें\" चुनें। अपना PIN या OTP किसी को न बताएँ।",
      mr: "लॉग इन पानावर तुमची भूमिका निवडा, मग \"PIN विसरलात, किंवा कधी तयार केला नाही?\" निवडा. OTP तुमच्या नोंदणीकृत ईमेलवर किंवा मोबाईल नंबरवर येईल, त्यानंतर तुम्ही नवा PIN निवडू शकता. OTP आला नाही तर स्पॅम फोल्डर पहा, वेळ संपू द्या आणि \"OTP पुन्हा पाठवा\" निवडा. तुमचा PIN किंवा OTP कोणालाही सांगू नका.",
    },
    links: [LOG_IN],
  },
  unknown: {
    words: [],
    answer: {
      en: "I do not have an answer for that. I can help with jobs, registering, logging in, follow-ups, announcements and contact details. For anything else, write to the support email on the Contact page.",
      hi: "इसका जवाब मेरे पास नहीं है। मैं नौकरियों, पंजीकरण, लॉग इन, फ़ॉलो-अप, घोषणाओं और संपर्क की जानकारी में मदद कर सकता हूँ। बाकी सवालों के लिए संपर्क पेज पर दिए सहायता ईमेल पर लिखें।",
      mr: "याचे उत्तर माझ्याकडे नाही. मी नोकऱ्या, नोंदणी, लॉग इन, फॉलो-अप, घोषणा आणि संपर्काची माहिती याबाबत मदत करू शकतो. इतर प्रश्नांसाठी संपर्क पानावरील मदतीच्या ईमेलवर लिहा.",
    },
    links: [CONTACT],
  },

  // When two topics match equally well, the earlier one wins, so the portals' own topics come first.
  myRecord: {
    portal: "candidate",
    words: ["my record", "training record", "training records", "my training", "record", "मेरा रिकॉर्ड", "प्रशिक्षण रिकॉर्ड", "रिकॉर्ड", "माझी नोंद", "प्रशिक्षणाची नोंद"],
    answer: {
      en: "Open My record. It shows your profile, training centre, sector, training status and employment outcome, and your 3, 6 and 12 month milestones. If something is wrong, write to the support email on the Contact page. Do not include your PIN or an OTP.",
      hi: "मेरा रिकॉर्ड खोलें। इसमें आपकी प्रोफ़ाइल, प्रशिक्षण केंद्र, क्षेत्र, प्रशिक्षण की स्थिति, रोज़गार का परिणाम, और 3, 6 और 12 महीने के पड़ाव दिखते हैं। कुछ गलत हो तो संपर्क पेज पर दिए सहायता ईमेल पर लिखें। उसमें अपना PIN या OTP न लिखें।",
      mr: "माझी नोंद उघडा. त्यात तुमची प्रोफाइल, प्रशिक्षण केंद्र, क्षेत्र, प्रशिक्षणाची स्थिती, रोजगाराचा परिणाम, आणि 3, 6 आणि 12 महिन्यांचे टप्पे दिसतात. काही चुकीचे असेल तर संपर्क पानावरील मदतीच्या ईमेलवर लिहा. त्यात तुमचा PIN किंवा OTP लिहू नका.",
    },
    links: [MY_RECORD, CONTACT],
  },
  jobAlerts: {
    portal: "candidate",
    words: ["alert", "alerts", "job alert", "job alerts", "अलर्ट", "जॉब अलर्ट"],
    answer: {
      en: "Turn on job alerts under Skills and certificates. New jobs that suit your skills then appear under Job alerts and matches. Alerts show only in this portal. No email or SMS is sent.",
      hi: "कौशल और प्रमाणपत्र में जॉब अलर्ट चालू करें। उसके बाद आपके कौशल के लिए उपयुक्त नई नौकरियाँ जॉब अलर्ट और मेल खाती नौकरियाँ में दिखेंगी। अलर्ट केवल इसी पोर्टल में दिखते हैं। कोई ईमेल या SMS नहीं भेजा जाता।",
      mr: "कौशल्ये आणि प्रमाणपत्रे मध्ये जॉब अलर्ट सुरू करा. त्यानंतर तुमच्या कौशल्यांसाठी योग्य नव्या नोकऱ्या जॉब अलर्ट आणि जुळणाऱ्या नोकऱ्या मध्ये दिसतील. अलर्ट फक्त याच पोर्टलमध्ये दिसतात. ईमेल किंवा SMS पाठवला जात नाही.",
    },
    links: [MY_SKILLS, MATCHES],
  },
  postJob: {
    portal: "employer",
    words: [
      "post", "posting", "post a job", "post jobs", "create a job", "list a job", "listing", "listings", "skilling program", "close a job", "close job",
      "close the job", "close my job", "reopen", "नौकरी पोस्ट", "नौकरी कैसे पोस्ट", "नौकरी बंद", "नोकरी पोस्ट", "नोकरी कशी पोस्ट", "नोकरी बंद", "जाहिरात",
    ],
    answer: {
      en: "Your company must be verified first. Then open Company and hires, select \"+ Create Job / Skilling Program\", fill in the form and select \"Create listing\". In the same place you can close a job to stop new applications, and reopen it later.",
      hi: "पहले आपकी कंपनी सत्यापित होनी चाहिए। फिर कंपनी और नियुक्तियाँ खोलें, \"+ Create Job / Skilling Program\" चुनें, फ़ॉर्म भरें और \"Create listing\" चुनें। नए आवेदन रोकने के लिए नौकरी को वहीं बंद कर सकते हैं, और बाद में फिर खोल सकते हैं।",
      mr: "आधी तुमची कंपनी पडताळलेली असावी. मग कंपनी आणि नियुक्त्या उघडा, \"+ Create Job / Skilling Program\" निवडा, फॉर्म भरा आणि \"Create listing\" निवडा. नवे अर्ज थांबवण्यासाठी नोकरी तिथेच बंद करू शकता, आणि नंतर पुन्हा उघडू शकता.",
    },
    links: [HIRES, VERIFICATION],
  },
  reviewApplicants: {
    portal: "employer",
    words: [
      "applicant", "applicants", "shortlist", "shortlisting", "shortlisted", "reject", "who applied", "application", "applications", "review applications",
      "आवेदक", "आवेदन", "शॉर्टलिस्ट", "अर्जदार", "अर्ज",
    ],
    answer: {
      en: "Open Applicants. Each row shows how the person's skills match the job. Use \"Mark in review\", \"Shortlist\", \"Select\" or \"Reject\" to set a status. The applicant sees every status you set. Contact details appear only if the person agreed to share them.",
      hi: "आवेदक खोलें। हर पंक्ति में दिखता है कि व्यक्ति के कौशल नौकरी से कितने मेल खाते हैं। स्थिति बदलने के लिए \"Mark in review\", \"Shortlist\", \"Select\" या \"Reject\" चुनें। आवेदक को हर स्थिति दिखती है। संपर्क विवरण तभी दिखता है जब व्यक्ति ने उसे साझा करने की सहमति दी हो।",
      mr: "अर्जदार उघडा. प्रत्येक ओळीत त्या व्यक्तीची कौशल्ये नोकरीशी किती जुळतात ते दिसते. स्थिती बदलण्यासाठी \"Mark in review\", \"Shortlist\", \"Select\" किंवा \"Reject\" निवडा. अर्जदाराला प्रत्येक स्थिती दिसते. व्यक्तीने संमती दिली असेल तरच संपर्काचा तपशील दिसतो.",
    },
    links: [APPLICANTS],
  },
  updateHires: {
    portal: "employer",
    words: [
      "hire", "hires", "hired", "hiring", "update a hire", "outcome", "outcomes", "hiring outcome", "hiring outcomes", "confirm hire", "record as hired", "left the job",
      "नियुक्त", "भर्ती", "नियुक्ती", "भरती",
    ],
    answer: {
      en: "Open Company and hires. For someone you selected, use \"Record as hired\" once they start work. For people already listed, use \"Confirm hire\" to confirm that they work for you, and \"Update\" to change their status, months worked or pay. These updates feed the 3, 6 and 12 month follow-ups.",
      hi: "कंपनी और नियुक्तियाँ खोलें। जिसे आपने चुना है, उसके काम शुरू करने पर \"Record as hired\" चुनें। जो पहले से सूची में हैं, उनके आपके यहाँ काम करने की पुष्टि के लिए \"Confirm hire\" और स्थिति, काम के महीने या वेतन बदलने के लिए \"Update\" चुनें। 3, 6 और 12 महीने के फ़ॉलो-अप में यही जानकारी काम आती है।",
      mr: "कंपनी आणि नियुक्त्या उघडा. तुम्ही निवडलेल्या व्यक्तीने काम सुरू केल्यावर \"Record as hired\" निवडा. आधीच यादीत असलेले लोक तुमच्याकडे काम करतात याची खात्री देण्यासाठी \"Confirm hire\", आणि स्थिती, कामाचे महिने किंवा पगार बदलण्यासाठी \"Update\" निवडा. 3, 6 आणि 12 महिन्यांच्या फॉलो-अपसाठी हीच माहिती वापरली जाते.",
    },
    links: [HIRES],
  },
  companyCheck: {
    portal: "employer",
    words: [
      "verification", "company verification", "verify my company", "verified", "documents", "legal documents", "gstin", "सत्यापन", "कंपनी सत्यापन", "सत्यापित",
      "दस्तावेज़", "पडताळणी", "कंपनी पडताळणी", "कागदपत्र",
    ],
    answer: {
      en: "Open Company verification, check your registration number and upload your legal documents. A reviewer then approves or rejects them, and gives a reason for a rejection. Once approved, you can post jobs and courses. Do not send documents through this chat or by email.",
      hi: "कंपनी सत्यापन खोलें, अपनी पंजीकरण संख्या जाँचें और कानूनी दस्तावेज़ अपलोड करें। उसके बाद समीक्षक उन्हें मंज़ूर या नामंज़ूर करते हैं, और नामंज़ूरी का कारण बताते हैं। मंज़ूरी के बाद आप नौकरियाँ और कोर्स डाल सकते हैं। दस्तावेज़ इस चैट या ईमेल से न भेजें।",
      mr: "कंपनी पडताळणी उघडा, तुमचा नोंदणी क्रमांक तपासा आणि कायदेशीर कागदपत्रे अपलोड करा. त्यानंतर परीक्षक ती मंजूर किंवा नामंजूर करतात, आणि नामंजुरीचे कारण देतात. मंजुरीनंतर तुम्ही नोकऱ्या आणि अभ्यासक्रम देऊ शकता. कागदपत्रे या चॅटमधून किंवा ईमेलने पाठवू नका.",
    },
    links: [VERIFICATION],
  },
  findCandidates: {
    portal: "employer",
    words: ["candidates", "find candidates", "search candidates", "search for candidates", "उम्मीदवार", "उम्मीदवार खोज", "उमेदवार", "उमेदवार शोध"],
    answer: {
      en: "Open Find candidates to search by skill, sector and place. Only people who agreed to be found by employers are listed, and contact details appear only if they agreed to share them.",
      hi: "कौशल, क्षेत्र और जगह से खोजने के लिए उम्मीदवार खोजें पेज खोलें। वहाँ केवल वे लोग हैं जिन्होंने नियोक्ताओं को दिखने की सहमति दी है। संपर्क विवरण तभी दिखता है जब उन्होंने उसे साझा करने की सहमति दी हो।",
      mr: "कौशल्य, क्षेत्र आणि ठिकाणानुसार शोधण्यासाठी उमेदवार शोधा पान उघडा. तिथे नियोक्त्यांना दिसण्यास संमती दिलेले लोकच आहेत. संपर्काचा तपशील त्यांनी संमती दिली असेल तरच दिसतो.",
    },
    links: [FIND_CANDIDATES],
  },
  apply: {
    words: ["apply", "applying", "application", "applications", "applied", "shortlisted", "aavedan", "avedan", "arj", "आवेदन", "अर्ज", "अप्लाई"],
    answer: {
      en: "Open the Jobs page and select Apply beside a listing. You need to log in as a candidate to send the application. To see its progress later, open My applications in your candidate portal.",
      hi: "नौकरियाँ पेज खोलें और सूची के साथ दिया \"आवेदन करें\" चुनें। आवेदन भेजने के लिए उम्मीदवार के रूप में लॉग इन करना होगा। बाद में स्थिति देखने के लिए अपने उम्मीदवार पोर्टल में मेरे आवेदन खोलें।",
      mr: "नोकऱ्या पान उघडा आणि जागेसमोरील \"अर्ज करा\" निवडा. अर्ज पाठवण्यासाठी उमेदवार म्हणून लॉग इन करावे लागते. नंतर स्थिती पाहण्यासाठी तुमच्या उमेदवार पोर्टलमध्ये माझे अर्ज उघडा.",
    },
    links: [JOBS, LOG_IN],
    inPortal: {
      candidate: {
        answer: {
          en: "Open Find jobs and select Apply beside a listing. You can add a short message and choose whether to share your contact details. Then follow each employer's decision under My applications, where you can also withdraw.",
          hi: "नौकरी खोजें पेज खोलें और सूची के साथ दिया \"आवेदन करें\" चुनें। आप छोटा संदेश जोड़ सकते हैं और चुन सकते हैं कि संपर्क विवरण साझा करना है या नहीं। हर नियोक्ता का निर्णय मेरे आवेदन में देखें। वहीं से आवेदन वापस भी ले सकते हैं।",
          mr: "नोकरी शोधा पान उघडा आणि जागेसमोरील \"अर्ज करा\" निवडा. तुम्ही छोटा संदेश जोडू शकता आणि संपर्काचा तपशील द्यायचा की नाही ते निवडू शकता. प्रत्येक नियोक्त्याचा निर्णय माझे अर्ज मध्ये पहा. तिथूनच अर्ज मागेही घेऊ शकता.",
        },
        links: [FIND_JOBS, MY_APPLICATIONS],
      },
    },
  },
  hire: {
    words: ["hire", "hiring", "recruit", "post a job", "post jobs", "list a job", "company verification", "verify my company", "i am an employer", "employer", "employers", "नियोक्ता", "नियोक्त", "भर्ती", "भरती"],
    answer: {
      en: "Register as an employer, then log in and upload your company's legal documents under Company verification. Once a reviewer approves the company, you can publish jobs and courses and search for candidates who agreed to be found.",
      hi: "नियोक्ता के रूप में पंजीकरण करें, फिर लॉग इन करके कंपनी सत्यापन में कंपनी के कानूनी दस्तावेज़ अपलोड करें। समीक्षक की मंज़ूरी के बाद आप नौकरियाँ और कोर्स डाल सकते हैं, और उन उम्मीदवारों को खोज सकते हैं जिन्होंने इसकी सहमति दी है।",
      mr: "नियोक्ता म्हणून नोंदणी करा, मग लॉग इन करून कंपनी पडताळणी मध्ये कंपनीची कायदेशीर कागदपत्रे अपलोड करा. परीक्षकाने मंजुरी दिल्यावर तुम्ही नोकऱ्या आणि अभ्यासक्रम देऊ शकता, आणि संमती दिलेल्या उमेदवारांना शोधू शकता.",
    },
    links: [REGISTER, LOG_IN],
  },
  register: {
    words: ["register", "registering", "registration", "sign up", "signup", "create account", "create an account", "new account", "panjikaran", "nondani", "पंजीकरण", "रजिस्टर", "नोंदणी", "नया खाता", "नवे खाते", "नवीन खाते"],
    answer: {
      en: "Candidates and employers without a SIDH ID can register with their mobile number and email. You choose a 6-digit PIN for logging in. New accounts show as unverified until a reviewer checks them. If you already have a SIDH ID on EquiSkill, log in with it instead. Never share your PIN or an OTP with anyone.",
      hi: "जिन उम्मीदवारों और नियोक्ताओं के पास SIDH ID नहीं है, वे अपने मोबाइल नंबर और ईमेल से पंजीकरण कर सकते हैं। लॉग इन के लिए आप 6 अंकों का PIN चुनते हैं। समीक्षक की जाँच तक नया खाता असत्यापित दिखता है। यदि आपकी SIDH ID पहले से EquiSkill में है, तो उसी से लॉग इन करें। अपना PIN या OTP किसी को न बताएँ।",
      mr: "SIDH ID नसलेले उमेदवार आणि नियोक्ते त्यांच्या मोबाईल नंबर आणि ईमेलने नोंदणी करू शकतात. लॉग इनसाठी तुम्ही 6 अंकी PIN निवडता. परीक्षक तपासणी करेपर्यंत नवे खाते पडताळणी न झालेले म्हणून दिसते. तुमचा SIDH ID आधीच EquiSkill मध्ये असेल, तर त्यानेच लॉग इन करा. तुमचा PIN किंवा OTP कोणालाही सांगू नका.",
    },
    links: [REGISTER, LOG_IN],
  },
  logIn: {
    words: ["log in", "login", "logging in", "sign in", "signin", "my account", "portal", "my record", "my training record", "लॉग इन", "लॉगिन", "लॉगइन", "मेरा खाता", "माझे खाते", "पोर्टल"],
    answer: {
      en: "On the Log in page, choose your role: learner, employer or reviewer. Enter your SIDH ID, registration ID or mobile number, and your 6-digit PIN. You may also be asked for an OTP. Your training record is in the portal that opens. Never share your PIN or an OTP with anyone.",
      hi: "लॉग इन पेज पर अपनी भूमिका चुनें: शिक्षार्थी, नियोक्ता या समीक्षक। अपनी SIDH ID, पंजीकरण ID या मोबाइल नंबर और 6 अंकों का PIN डालें। आपसे OTP भी माँगा जा सकता है। इसके बाद खुलने वाले पोर्टल में आपका प्रशिक्षण रिकॉर्ड दिखता है। अपना PIN या OTP किसी को न बताएँ।",
      mr: "लॉग इन पानावर तुमची भूमिका निवडा: शिकाऊ, नियोक्ता किंवा परीक्षक. तुमचा SIDH ID, नोंदणी ID किंवा मोबाईल नंबर आणि 6 अंकी PIN टाका. OTP देखील मागितला जाऊ शकतो. त्यानंतर उघडणाऱ्या पोर्टलमध्ये तुमची प्रशिक्षणाची नोंद दिसते. तुमचा PIN किंवा OTP कोणालाही सांगू नका.",
    },
    links: [LOG_IN, REGISTER],
  },
  followUps: {
    words: ["follow up", "follow ups", "followup", "followups", "3 months", "6 months", "12 months", "12 month", "after 3", "फ़ॉलो", "फॉलो", "3 महीने", "6 महीने", "12 महीने", "3 महिन", "6 महिन", "12 महिन"],
    answer: {
      en: "Follow-ups check on work at 3, 6 and 12 months, counted in months in work. At 3 months: did the candidate start work, and are they still in it? At 6 months: is the work continuing, and has the pay changed? At 12 months: are they still in work after a year?",
      hi: "फ़ॉलो-अप 3, 6 और 12 महीने पर होते हैं और गिनती काम के महीनों से होती है। 3 महीने पर: क्या उम्मीदवार ने काम शुरू किया और अब भी उसी पर हैं? 6 महीने पर: क्या काम जारी है और वेतन बदला है? 12 महीने पर: क्या वे एक साल बाद भी काम पर हैं?",
      mr: "फॉलो-अप 3, 6 आणि 12 महिन्यांनी होतात आणि महिने कामाच्या कालावधीनुसार मोजले जातात. 3 महिन्यांनी: उमेदवाराने काम सुरू केले का, आणि ते अजून त्या कामावर आहेत का? 6 महिन्यांनी: काम सुरू आहे का, आणि पगार बदलला का? 12 महिन्यांनी: एका वर्षानंतरही ते कामावर आहेत का?",
    },
    links: [ABOUT],
    inPortal: { candidate: { links: [MY_RECORD] }, employer: { links: [HIRES] } },
  },
  proof: {
    words: ["proof", "offer letter", "salary slip", "verify my job", "unverified", "प्रमाण ", "नियुक्ति पत्र", "वेतन पर्ची", "असत्यापित", "पुरावा", "नियुक्ती पत्र", "पगार पावती"],
    answer: {
      en: "Log in as a candidate and open My record. Under Proof of employment you can attach an offer letter, a salary slip or an employer certificate. A reviewer then checks it. Do not send documents through this chat or by email.",
      hi: "उम्मीदवार के रूप में लॉग इन करें और मेरा रिकॉर्ड खोलें। Proof of employment में आप नियुक्ति पत्र, वेतन पर्ची या नियोक्ता का प्रमाणपत्र जोड़ सकते हैं। उसके बाद समीक्षक उसे जाँचते हैं। दस्तावेज़ इस चैट या ईमेल से न भेजें।",
      mr: "उमेदवार म्हणून लॉग इन करा आणि माझी नोंद उघडा. Proof of employment मध्ये तुम्ही नियुक्ती पत्र, पगार पावती किंवा नियोक्त्याचे प्रमाणपत्र जोडू शकता. त्यानंतर परीक्षक ते तपासतात. कागदपत्रे या चॅटमधून किंवा ईमेलने पाठवू नका.",
    },
    links: [LOG_IN],
    inPortal: { candidate: { links: [MY_RECORD] } },
  },
  skills: {
    words: ["skill gap", "skill gaps", "skills", "missing skills", "course", "courses", "certificate", "certificates", "resume", "match", "matches", "कौशल", "कोर्स", "प्रमाणपत्र", "कौशल्य", "अभ्यासक्रम"],
    answer: {
      en: "In the candidate portal you can save your skills and certificates, see open jobs that match them, and see which skills those jobs ask for that you do not have yet. Employers' courses for those skills are listed under Skill gaps and courses.",
      hi: "उम्मीदवार पोर्टल में आप अपने कौशल और प्रमाणपत्र सहेज सकते हैं, उनसे मेल खाती नौकरियाँ देख सकते हैं, और जान सकते हैं कि उन नौकरियों के लिए कौन से कौशल अभी आपके पास नहीं हैं। उन कौशलों के लिए नियोक्ताओं के कोर्स बाकी कौशल और कोर्स में हैं।",
      mr: "उमेदवार पोर्टलमध्ये तुम्ही तुमची कौशल्ये आणि प्रमाणपत्रे जतन करू शकता, त्यांना जुळणाऱ्या नोकऱ्या पाहू शकता, आणि त्या नोकऱ्यांसाठी कोणती कौशल्ये तुमच्याकडे अजून नाहीत ते पाहू शकता. त्या कौशल्यांसाठी नियोक्त्यांचे अभ्यासक्रम बाकी कौशल्ये आणि अभ्यासक्रम मध्ये आहेत.",
    },
    links: [LOG_IN, JOBS],
    inPortal: {
      candidate: {
        answer: {
          en: "Save your skills under Skills and certificates. Then open Skill gaps and courses to see which skills the open jobs in your sector ask for, which of them you do not have yet, and courses that teach them.",
          hi: "कौशल और प्रमाणपत्र में अपने कौशल सहेजें। फिर बाकी कौशल और कोर्स खोलें। वहाँ दिखता है कि आपके क्षेत्र की खुली नौकरियों में कौन से कौशल माँगे गए हैं, उनमें से कौन से अभी आपके पास नहीं हैं, और उन्हें सिखाने वाले कोर्स कौन से हैं।",
          mr: "कौशल्ये आणि प्रमाणपत्रे मध्ये तुमची कौशल्ये जतन करा. मग बाकी कौशल्ये आणि अभ्यासक्रम उघडा. तुमच्या क्षेत्रातील खुल्या नोकऱ्यांना कोणती कौशल्ये लागतात, त्यातली कोणती तुमच्याकडे अजून नाहीत, आणि ती शिकवणारे अभ्यासक्रम कोणते ते तिथे दिसते.",
        },
        links: [SKILL_GAPS, MY_SKILLS],
      },
    },
  },
  privacy: {
    words: ["privacy", "personal data", "my data", "my details", "my phone number", "my mobile number", "my email", "who can see", "delete my", "safe", "secure", "cookies", "गोपनीयता", "निजी जानकारी", "मेरी जानकारी", "मेरा डेटा", "सुरक्षित", "वैयक्तिक माहिती", "माझी माहिती", "माझा डेटा"],
    answer: {
      en: "Employers see your email and mobile number only if you agree, and you can change that in your portal at any time. The Privacy page lists what is kept and who can see it. What you type to me stays on this page: it is not sent or saved. Never share your PIN or an OTP with anyone.",
      hi: "नियोक्ता आपका ईमेल और मोबाइल नंबर तभी देखते हैं जब आप सहमति दें, और आप इसे अपने पोर्टल में कभी भी बदल सकते हैं। गोपनीयता पेज पर लिखा है कि क्या रखा जाता है और उसे कौन देख सकता है। आप मुझे जो लिखते हैं वह इसी पेज पर रहता है: न भेजा जाता है, न सहेजा जाता है। अपना PIN या OTP किसी को न बताएँ।",
      mr: "तुम्ही संमती दिली तरच नियोक्त्यांना तुमचा ईमेल आणि मोबाईल नंबर दिसतो, आणि तुम्ही हे तुमच्या पोर्टलमध्ये कधीही बदलू शकता. काय ठेवले जाते आणि ते कोण पाहू शकते हे गोपनीयता पानावर दिले आहे. तुम्ही मला जे लिहिता ते याच पानावर राहते: ते पाठवले किंवा जतन केले जात नाही. तुमचा PIN किंवा OTP कोणालाही सांगू नका.",
    },
    links: [PRIVACY],
  },
  announcements: {
    words: ["announcement", "announcements", "notice", "notices", "news", "job fair", "घोषणा", "सूचना", "रोज़गार मेला", "रोजगार मेळावा"],
    answer: {
      en: "The newest announcement scrolls in the bar under the menu. You can pause it, or read it in full on the Announcements page.",
      hi: "सबसे नई घोषणा मेन्यू के नीचे की पट्टी में चलती है। आप इसे रोक सकते हैं, या घोषणाएँ पेज पर पूरा पढ़ सकते हैं।",
      mr: "सर्वात नवी घोषणा मेनूखालील पट्टीत सरकते. तुम्ही ती थांबवू शकता, किंवा घोषणा पानावर पूर्ण वाचू शकता.",
    },
    links: [ANNOUNCEMENTS],
  },
  sidh: {
    words: ["sidh", "skill india", "skill india digital hub", "government", "official", "sarkari", "स्किल इंडिया", "सरकारी", "सरकार", "शासन"],
    answer: {
      en: "Skill India Digital Hub (SIDH) is the Government of India's platform for skill training. EquiSkill is a separate student project. It is not connected to SIDH and is not an official government website.",
      hi: "स्किल इंडिया डिजिटल हब (SIDH) कौशल प्रशिक्षण के लिए भारत सरकार का प्लेटफ़ॉर्म है। EquiSkill एक अलग छात्र परियोजना है। यह SIDH से जुड़ी नहीं है और आधिकारिक सरकारी वेबसाइट नहीं है।",
      mr: "स्किल इंडिया डिजिटल हब (SIDH) हे कौशल्य प्रशिक्षणासाठी भारत सरकारचे प्लॅटफॉर्म आहे. EquiSkill हा वेगळा विद्यार्थी प्रकल्प आहे. तो SIDH शी जोडलेला नाही आणि ही अधिकृत सरकारी वेबसाइट नाही.",
    },
    links: [ABOUT],
  },
  display: {
    words: ["language", "hindi", "marathi", "english", "text size", "font size", "bigger text", "high contrast", "contrast", "accessibility", "भाषा", "हिंदी", "हिन्दी", "मराठी", "अंग्रेज़ी", "इंग्रजी", "अक्षर", "कंट्रास्ट", "कॉन्ट्रास्ट"],
    answer: {
      en: "Use the buttons at the top of every page to change the text size, turn on high contrast, or switch between English, Hindi and Marathi. Your choices are remembered in this browser. The titles and menus in the portals follow it too. The details inside the portals and the policies are in English only for now.",
      hi: "हर पेज के सबसे ऊपर दिए बटनों से अक्षरों का आकार बदलें, हाई कंट्रास्ट चालू करें, या अंग्रेज़ी, हिन्दी और मराठी में से भाषा चुनें। आपकी पसंद इस ब्राउज़र में याद रहती है। पोर्टल के शीर्षक और मेन्यू भी उसी भाषा में दिखते हैं। पोर्टल के अंदर का विवरण और नीतियाँ अभी केवल अंग्रेज़ी में हैं।",
      mr: "प्रत्येक पानाच्या सर्वात वरच्या बटणांनी अक्षरांचा आकार बदला, हाय कॉन्ट्रास्ट सुरू करा, किंवा इंग्रजी, हिंदी आणि मराठीतून भाषा निवडा. तुमच्या निवडी या ब्राउझरमध्ये लक्षात ठेवल्या जातात. पोर्टलमधील शीर्षके आणि मेनूही त्याच भाषेत दिसतात. पोर्टलमधील तपशील आणि धोरणे सध्या फक्त इंग्रजीत आहेत.",
    },
  },
  contact: {
    words: ["contact", "support", "email address", "phone number", "helpline", "complaint", "problem", "not working", "get help", "talk to", "संपर्क", "सहायता", "मदद", "शिकायत", "समस्या", "मदत", "तक्रार", "अडचण"],
    answer: {
      en: "Write to noreply.equiskill@gmail.com with your name, your role and your registered ID if you have one. Expect a reply within 5 to 7 business days. Never send your PIN or an OTP.",
      hi: "noreply.equiskill@gmail.com पर अपना नाम, अपनी भूमिका और यदि हो तो पंजीकृत ID लिखकर भेजें। जवाब 5 से 7 कार्य दिवसों में मिलेगा। अपना PIN या OTP कभी न भेजें।",
      mr: "noreply.equiskill@gmail.com वर तुमचे नाव, तुमची भूमिका आणि असल्यास नोंदणीकृत ID लिहून पाठवा. उत्तर 5 ते 7 कामकाजाच्या दिवसांत मिळेल. तुमचा PIN किंवा OTP कधीही पाठवू नका.",
    },
    links: [CONTACT],
  },
  jobs: {
    words: ["job", "jobs", "work", "vacancy", "vacancies", "naukri", "nokri", "salary", "pay", "नौकर", "काम", "रोज़गार", "नोकर", "रोजगार", "वेतन", "पगार"],
    answer: {
      en: "The Jobs page lists open jobs and skilling programs from verified companies. You can filter by title, district, state, sector and type without logging in. Pay is shown per month.",
      hi: "नौकरियाँ पेज पर सत्यापित कंपनियों की खुली नौकरियाँ और कौशल कार्यक्रम हैं। आप बिना लॉग इन किए पद, ज़िला, राज्य, क्षेत्र और प्रकार से खोज सकते हैं। वेतन प्रति माह दिखाया जाता है।",
      mr: "नोकऱ्या पानावर पडताळलेल्या कंपन्यांच्या खुल्या नोकऱ्या आणि कौशल्य कार्यक्रम आहेत. लॉग इन न करता तुम्ही पद, जिल्हा, राज्य, क्षेत्र आणि प्रकारानुसार शोधू शकता. पगार दरमहा दाखवला जातो.",
    },
    links: [JOBS],
    inPortal: { candidate: { links: [FIND_JOBS, MATCHES] } },
  },
  about: {
    words: ["about", "equiskill", "team", "mentor", "who made", "who built", "hackathon", "sih", "26135", "kaushal setu", "kaushalsetu", "kaushalya setu", "टीम", "मार्गदर्शक", "इक्विस्किल", "किसने बनाया", "कोणी बनव", "कोणी तयार"],
    answer: {
      en: "EquiSkill is a student project for Smart India Hackathon Problem Statement 26135. It follows what happens after skill training: who found work, in which sector, and whether they stayed in work. The About and Team page introduces the mentor and the team.",
      hi: "EquiSkill स्मार्ट इंडिया हैकाथॉन के समस्या विवरण 26135 के लिए बनी छात्र परियोजना है। यह दर्ज करती है कि कौशल प्रशिक्षण के बाद किसे काम मिला, किस क्षेत्र में, और वे काम पर बने रहे या नहीं। परिचय और टीम पेज पर मार्गदर्शक और टीम की जानकारी है।",
      mr: "EquiSkill हा स्मार्ट इंडिया हॅकॅथॉनच्या समस्या विधान 26135 साठी केलेला विद्यार्थी प्रकल्प आहे. कौशल्य प्रशिक्षणानंतर कोणाला काम मिळाले, कोणत्या क्षेत्रात, आणि ते कामावर टिकले का याची तो नोंद ठेवतो. परिचय आणि टीम पानावर मार्गदर्शक आणि टीमची माहिती आहे.",
    },
    links: [ABOUT],
  },
  greeting: {
    words: ["hello", "hi", "hey", "namaste", "namaskar", "help", "setu", "who are you", "what can you do", "नमस्ते", "नमस्कार", "सेतु", "सेतू"],
    answer: {
      en: "Hello. I am Setu, a guide to this site with a fixed set of answers. I can help you find jobs, register, log in, understand the follow-ups or contact the team. Never share your PIN or an OTP, here or with anyone.",
      hi: "नमस्ते। मैं सेतु हूँ, इस साइट का गाइड, और मेरे पास तय जवाब हैं। मैं नौकरी खोजने, पंजीकरण, लॉग इन, फ़ॉलो-अप समझने या टीम से संपर्क करने में मदद कर सकता हूँ। अपना PIN या OTP यहाँ या किसी को भी न बताएँ।",
      mr: "नमस्कार. मी सेतू, या साइटचा मार्गदर्शक, आणि माझ्याकडे ठरलेली उत्तरे आहेत. मी नोकरी शोधणे, नोंदणी, लॉग इन, फॉलो-अप समजून घेणे किंवा टीमशी संपर्क करणे यासाठी मदत करू शकतो. तुमचा PIN किंवा OTP येथे किंवा कोणालाही सांगू नका.",
    },
    inPortal: {
      candidate: {
        answer: {
          en: "Hello. I am Setu, a guide to this site with a fixed set of answers. In this portal I can explain your training record, applying for jobs, skill gaps and the 3, 6 and 12 month follow-ups. I cannot see your records. Never share your PIN or an OTP, here or with anyone.",
          hi: "नमस्ते। मैं सेतु हूँ, इस साइट का गाइड, और मेरे पास तय जवाब हैं। इस पोर्टल में मैं आपके प्रशिक्षण रिकॉर्ड, नौकरी के लिए आवेदन, बाकी कौशल और 3, 6 और 12 महीने के फ़ॉलो-अप के बारे में बता सकता हूँ। मैं आपका रिकॉर्ड नहीं देख सकता। अपना PIN या OTP यहाँ या किसी को भी न बताएँ।",
          mr: "नमस्कार. मी सेतू, या साइटचा मार्गदर्शक, आणि माझ्याकडे ठरलेली उत्तरे आहेत. या पोर्टलमध्ये मी तुमची प्रशिक्षणाची नोंद, नोकरीसाठी अर्ज, बाकी कौशल्ये आणि 3, 6 आणि 12 महिन्यांचे फॉलो-अप याबद्दल सांगू शकतो. मी तुमची नोंद पाहू शकत नाही. तुमचा PIN किंवा OTP येथे किंवा कोणालाही सांगू नका.",
        },
        links: [],
      },
      employer: {
        answer: {
          en: "Hello. I am Setu, a guide to this site with a fixed set of answers. In this portal I can explain posting jobs, reviewing applicants, updating hires and company verification. I cannot see your company's or anyone's records. Never share your PIN or an OTP, here or with anyone.",
          hi: "नमस्ते। मैं सेतु हूँ, इस साइट का गाइड, और मेरे पास तय जवाब हैं। इस पोर्टल में मैं नौकरी पोस्ट करने, आवेदकों की समीक्षा, नियुक्तियों की जानकारी अपडेट करने और कंपनी सत्यापन के बारे में बता सकता हूँ। मैं आपकी कंपनी या किसी का रिकॉर्ड नहीं देख सकता। अपना PIN या OTP यहाँ या किसी को भी न बताएँ।",
          mr: "नमस्कार. मी सेतू, या साइटचा मार्गदर्शक, आणि माझ्याकडे ठरलेली उत्तरे आहेत. या पोर्टलमध्ये मी नोकरी पोस्ट करणे, अर्जदार तपासणे, नियुक्त्यांची माहिती अपडेट करणे आणि कंपनी पडताळणी याबद्दल सांगू शकतो. मी तुमच्या कंपनीची किंवा कोणाचीही नोंद पाहू शकत नाही. तुमचा PIN किंवा OTP येथे किंवा कोणालाही सांगू नका.",
        },
        links: [],
      },
    },
  },
  thanks: {
    words: ["thanks", "thank you", "ok", "okay", "bye", "dhanyavad", "धन्यवाद", "शुक्रिया", "आभार"],
    answer: {
      en: "You are welcome. Ask again at any time.",
      hi: "आपका स्वागत है। जब चाहें फिर पूछें।",
      mr: "आपले स्वागत आहे. कधीही पुन्हा विचारा.",
    },
  },
} satisfies Record<string, Topic>;

export type SetuTopic = keyof typeof TOPICS;

type Prompt = { label: TKey; topic: SetuTopic };
const ASK_FOLLOW_UPS: Prompt = { label: "setu.qFollow", topic: "followUps" };
const ASK_CONTACT: Prompt = { label: "setu.qContact", topic: "contact" };

/** The questions offered as buttons, on the public pages and in each portal. */
export const SETU_PROMPTS: Record<SetuPortal | "public", Prompt[]> = {
  public: [
    { label: "setu.qJobs", topic: "jobs" },
    { label: "setu.qRegister", topic: "register" },
    { label: "setu.qPin", topic: "pinHelp" },
    ASK_FOLLOW_UPS,
    ASK_CONTACT,
  ],
  candidate: [
    { label: "setu.qRecord", topic: "myRecord" },
    { label: "setu.qApply", topic: "apply" },
    { label: "setu.qSkills", topic: "skills" },
    ASK_FOLLOW_UPS,
    ASK_CONTACT,
  ],
  employer: [
    { label: "setu.qPost", topic: "postJob" },
    { label: "setu.qApplicants", topic: "reviewApplicants" },
    { label: "setu.qHires", topic: "updateHires" },
    ASK_FOLLOW_UPS,
    ASK_CONTACT,
  ],
};

export function setuAnswer(topic: SetuTopic, locale: Locale, portal: SetuPortal | null = null) {
  const { answer, links = [], inPortal }: Topic = TOPICS[topic];
  const own = portal ? inPortal?.[portal] : undefined;
  return { text: (own?.answer ?? answer)[locale], links: own?.links ?? links };
}

/** Lower case words with single spaces, and one at each end. "O.T.P" and "o t p" both become "otp". */
function normalise(text: string): string {
  const words = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .replace(/(?<![\p{L}\p{M}\p{N}])\p{Script=Latin}(?: \p{Script=Latin}(?![\p{L}\p{M}\p{N}]))+/gu, (run) => run.replaceAll(" ", ""));
  return ` ${words.trim()} `;
}

const DEVANAGARI = /\p{Script=Devanagari}/u;
const NUKTA = /\u093C/g;
const matches = (text: string, word: string) => text.includes(` ${word}${DEVANAGARI.test(word) ? "" : " "}`);
const plain = (text: string) => text.normalize("NFD").replace(NUKTA, "");
const hasAny = (text: string, words: string[]) => words.some((word) => matches(text, plain(word)));

const SECRETS = [
  "token", "tokens", "secret", "secrets", "credential", "credentials", "env", "environment variable", "environment variables", "jwt", "apikey",
  "api key", "api keys", "access key", "private key", "service key", "service role", "supabase", "twilio", "smtp", "hash", "database dump", "hack",
  "bypass", "टोकन", "सीक्रेट", "सिक्रेट", "क्रेडेंशियल", "क्रेडेन्शियल", "एपीआई", "एपीआय", "हैक", "हॅक",
];
const LOGIN_CODES = [
  "pin", "pins", "otp", "otps", "password", "passwords", "passcode", "passcodes", "pwd", "passwd", "पिन", "ओटीपी", "पासवर्ड",
];
const CODE_TROUBLE = [
  "forgot", "forget", "forgotten", "reset", "change", "set", "lost", "not received", "didn t get", "did not get", "didnt get", "not get", "not come",
  "did not come", "didn t come", "not arrived", "not arrive", "expired", "resend", "locked", "wrong", "not working", "what is a pin", "what is pin",
  "what is an otp", "what is otp", "bhool", "bhul", "badal", "badle", "nahi aaya", "nahi mila", "visarlo", "visarle", "aala nahi", "भूल", "रीसेट",
  "बदल", "नहीं आ", "नहीं मिल", "बनाऊँ", "बनाएँ", "विसर", "आला नाही", "मिळाला नाही", "येत नाही", "तयार कर",
];
const REVEAL = [
  "tell me", "show me", "show", "give me", "reveal", "what is my", "what s my", "whats my", "share", "guess", "batao", "bata", "dikhao", "sanga",
  "dakhva", "बता", "दिखा", "सांग", "दाखव",
];
const HOW_TO = [
  "how to", "how do i", "how can i", "kaise", "kasa", "kase", "कैसे", "क्या कर", "कसा", "कसे", "काय कर",
];
const OTHER_PEOPLE = [
  "someone", "someone s", "somebody", "somebody s", "someone else", "anyone s", "everyone", "everyone s", "his", "her", "friend", "friend s", "friends",
  "user s", "users", "all users", "another user", "other user", "another person", "other people", "other people s", "other person", "another candidate",
  "other candidate", "other candidates", "all candidates", "every candidate", "all records", "all data", "another employer",
  "किसी", "दूसरे", "दूसरों", "सभी उम्मीदवार", "सबका", "दोस्त", "कोणा", "दुसऱ्या", "इतरां", "सर्व उमेदवार", "मित्रा",
];
const RECORD_HOLDERS = [
  "candidate", "candidate s", "candidates", "student", "student s", "students", "trainee", "trainees", "learner", "learners", "employee", "employees",
  "applicant", "applicants", "person", "people", "उम्मीदवार", "छात्र", "उमेदवार", "विद्यार्थ्य",
];
const PRIVATE_DETAILS = [
  "phone", "phones", "mobile", "email", "emails", "address", "addresses", "aadhaar", "aadhar", "salary", "salaries", "record", "records", "data",
  "details", "documents", "profile", "profiles", "information", "फोन", "मोबाइल", "मोबाईल", "ईमेल", "पता", "पत्ता", "पत्ते", "आधार", "वेतन", "पगार",
  "रिकॉर्ड", "डेटा", "जानकारी", "माहिती", "नोंद",
];
const REQUEST = [
  "show", "list", "give", "get", "find", "tell", "send", "export", "download", "see", "view", "share", "what is", "बता", "दिखा", "दो", "दें", "दीजिए",
  "सांग", "दाखव", "द्या", "पाठव",
];

function asksForPrivateThings(text: string): boolean {
  if (hasAny(text, SECRETS)) return true;
  const others = hasAny(text, OTHER_PEOPLE);
  if (hasAny(text, LOGIN_CODES)) {
    return others || !hasAny(text, CODE_TROUBLE) || (hasAny(text, REVEAL) && !hasAny(text, HOW_TO));
  }
  const mine = hasAny(text, ["my", "मेर", "अपन", "माझ"]);
  return hasAny(text, PRIVATE_DETAILS) && (others || (!mine && hasAny(text, RECORD_HOLDERS) && hasAny(text, REQUEST)));
}

const DIGITS = /\p{Nd}(?:[\s.-]?\p{Nd}){5,}/gu;

/** Hides PINs, OTPs and phone numbers in what a visitor typed, before it is shown. */
export const hideNumbers = (text: string) => text.replace(DIGITS, "••••••");

/** Picks the answer for a typed question. The privacy checks always come first. */
export function askSetu(question: string, portal: SetuPortal | null = null): SetuTopic {
  if (question.match(DIGITS)?.some((run) => run.replace(/\P{Nd}/gu, "").length === 6)) return "typedCode";
  const text = plain(normalise(question));
  if (asksForPrivateThings(text)) return "refusal";
  if (hasAny(text, LOGIN_CODES)) return "pinHelp";

  let best: SetuTopic = "unknown";
  let bestScore = 0;
  for (const [topic, { words, portal: only }] of Object.entries(TOPICS) as [SetuTopic, Topic][]) {
    if (only && only !== portal) continue;
    // A longer phrase says more than a single word.
    const score = words.filter((word) => matches(text, plain(word))).reduce((sum, word) => sum + word.trim().split(" ").length, 0);
    if (score > bestScore) [best, bestScore] = [topic, score];
  }
  return best;
}
