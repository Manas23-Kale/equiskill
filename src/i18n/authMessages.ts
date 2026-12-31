import type { Locale } from "./locales";

// What the login and registration routes answer when something is wrong. Used on the server only, so
// these stay out of the dictionaries that every visitor downloads.

const en = {
  // Any route
  waitSeconds: "Too many requests. Try again in {n} seconds.",
  waitMinutes: "Too many requests. Try again in {n} minutes.",
  waitHours: "Too many requests. Try again in {n} hours.",
  failed: "Something went wrong. Please try again.",
  notSetUp: "This feature is not set up yet. Please contact the project team.",

  // OTPs
  enterOtp: "Enter the 6-digit OTP.",
  badOtp: "This OTP is wrong or has expired. Check it, or request a new one.",
  wrongOtp: "Incorrect OTP.",
  tooManyTries: "Too many wrong attempts. Request a new OTP.",
  anotherTry: "Another attempt is in progress. Please try again.",
  otpNotSent: "The OTP could not be sent. Wait a minute and try again.",
  otpNotSentTo: "The OTP could not be sent. Check your email address, wait a minute and try again.",

  // Log in
  enterId: "Enter your SIDH ID, registration ID or mobile number.",
  enterIdAndOtp: "Enter your SIDH ID and the 6-digit OTP.",
  enterPin: "Enter your 6-digit PIN.",
  noMatch:
    "These details do not match an account for this portal. If you share your mobile number with another account, use your SIDH or registration ID.",
  reviewerNeedsOtp: "Reviewer logins need an OTP, and OTP delivery is not connected yet.",
  cannotSendOtp: "We cannot send an OTP to this account. Please contact the project team.",
  resetNeedsOtp: "A PIN can be reset only by OTP, and OTP delivery is not connected yet. Please contact the project team.",

  // PINs
  pinDigits: "Choose a PIN of 6 digits.",
  pinTooEasy: "This PIN is too easy to guess. Do not use repeated digits, digits in order or part of your mobile number.",

  // Registration
  chooseRole: "Choose candidate or employer.",
  agreeToTerms: "Agree to the terms of use and privacy notes to register.",
  fullName: "Enter your full name.",
  mobile: "Enter a 10-digit Indian mobile number.",
  email: "Enter a valid email address.",
  state: "Choose a state from the list.",
  district: "Enter your district.",
  sector: "Choose a sector from the list.",
  secondaryMobile: "The secondary phone must be a 10-digit Indian mobile number.",
  secondarySame: "The secondary phone must be different from your own.",
  companyName: "Enter your company name.",
  registrationType: "Choose a registration type from the list.",
  gstin: "Enter a 15-character GSTIN, such as 27ABCDE1234F1Z5.",
  cin: "Enter a 21-character CIN, such as U12345MH2020PTC123456.",
  udyam: "Enter an Udyam number, such as UDYAM-MH-01-1234567.",
  otherNumber: "Enter a registration number of 3 to 50 letters and digits.",
  trainingProvider: "Enter your training provider.",
  qualification: "Choose your qualification.",
  trainingStatus: "Choose your training status.",
  employmentStatus: "Choose your employment status.",
  registrationBusy: "Registration is busy. Please try again in an hour.",
  alreadyRegistered: "This mobile number is already registered for this role. Log in instead.",
};

export type AuthMessageKey = keyof typeof en;
type Messages = Record<AuthMessageKey, string>;

const hi: Messages = {
  waitSeconds: "बहुत ज़्यादा अनुरोध हुए हैं। {n} सेकंड बाद फिर से कोशिश करें।",
  waitMinutes: "बहुत ज़्यादा अनुरोध हुए हैं। {n} मिनट बाद फिर से कोशिश करें।",
  waitHours: "बहुत ज़्यादा अनुरोध हुए हैं। {n} घंटे बाद फिर से कोशिश करें।",
  failed: "कुछ गड़बड़ हो गई। कृपया फिर से कोशिश करें।",
  notSetUp: "यह सुविधा अभी चालू नहीं है। कृपया परियोजना टीम से संपर्क करें।",

  enterOtp: "6 अंकों का OTP लिखें।",
  badOtp: "यह OTP गलत है या इसका समय समाप्त हो गया है। इसे जाँचें, या नया OTP मँगाएँ।",
  wrongOtp: "OTP गलत है।",
  tooManyTries: "बहुत बार गलत OTP लिखा गया। नया OTP मँगाएँ।",
  anotherTry: "एक और कोशिश अभी चल रही है। कृपया फिर से कोशिश करें।",
  otpNotSent: "OTP नहीं भेजा जा सका। एक मिनट रुककर फिर से कोशिश करें।",
  otpNotSentTo: "OTP नहीं भेजा जा सका। अपना ईमेल पता जाँचें, और एक मिनट रुककर फिर से कोशिश करें।",

  enterId: "अपनी SIDH ID, पंजीकरण ID या मोबाइल नंबर लिखें।",
  enterIdAndOtp: "अपनी SIDH ID और 6 अंकों का OTP लिखें।",
  enterPin: "अपना 6 अंकों का PIN लिखें।",
  noMatch:
    "ये विवरण इस पोर्टल के किसी खाते से मेल नहीं खाते। अगर आपका मोबाइल नंबर किसी और खाते में भी है, तो अपनी SIDH ID या पंजीकरण ID लिखें।",
  reviewerNeedsOtp: "समीक्षक के लॉग इन के लिए OTP ज़रूरी है, और OTP भेजने की सुविधा अभी चालू नहीं है।",
  cannotSendOtp: "हम इस खाते पर OTP नहीं भेज सकते। कृपया परियोजना टीम से संपर्क करें।",
  resetNeedsOtp: "PIN केवल OTP से बदला जा सकता है, और OTP भेजने की सुविधा अभी चालू नहीं है। कृपया परियोजना टीम से संपर्क करें।",

  pinDigits: "6 अंकों का PIN चुनें।",
  pinTooEasy: "इस PIN का अंदाज़ा लगाना बहुत आसान है। एक जैसे अंक, क्रम वाले अंक या अपने मोबाइल नंबर का हिस्सा न रखें।",

  chooseRole: "उम्मीदवार या नियोक्ता चुनें।",
  agreeToTerms: "पंजीकरण के लिए उपयोग की शर्तों और गोपनीयता की जानकारी से सहमत हों।",
  fullName: "अपना पूरा नाम लिखें।",
  mobile: "10 अंकों का भारतीय मोबाइल नंबर लिखें।",
  email: "सही ईमेल पता लिखें।",
  state: "सूची से राज्य चुनें।",
  district: "अपना ज़िला लिखें।",
  sector: "सूची से क्षेत्र चुनें।",
  secondaryMobile: "दूसरा संपर्क नंबर 10 अंकों का भारतीय मोबाइल नंबर होना चाहिए।",
  secondarySame: "दूसरा संपर्क नंबर आपके अपने नंबर से अलग होना चाहिए।",
  companyName: "अपनी कंपनी का नाम लिखें।",
  registrationType: "सूची से पंजीकरण का प्रकार चुनें।",
  gstin: "15 अक्षरों और अंकों का GSTIN लिखें, जैसे 27ABCDE1234F1Z5।",
  cin: "21 अक्षरों और अंकों का CIN लिखें, जैसे U12345MH2020PTC123456।",
  udyam: "उद्यम नंबर लिखें, जैसे UDYAM-MH-01-1234567।",
  otherNumber: "3 से 50 अक्षरों और अंकों की पंजीकरण संख्या लिखें।",
  trainingProvider: "अपनी प्रशिक्षण संस्था का नाम लिखें।",
  qualification: "अपनी योग्यता चुनें।",
  trainingStatus: "अपने प्रशिक्षण की स्थिति चुनें।",
  employmentStatus: "अपने रोज़गार की स्थिति चुनें।",
  registrationBusy: "अभी बहुत ज़्यादा पंजीकरण हो रहे हैं। कृपया एक घंटे बाद फिर से कोशिश करें।",
  alreadyRegistered: "यह मोबाइल नंबर इस भूमिका के लिए पहले से पंजीकृत है। कृपया लॉग इन करें।",
};

const mr: Messages = {
  waitSeconds: "खूप जास्त विनंत्या झाल्या आहेत. {n} सेकंदांनी पुन्हा प्रयत्न करा.",
  waitMinutes: "खूप जास्त विनंत्या झाल्या आहेत. {n} मिनिटांनी पुन्हा प्रयत्न करा.",
  waitHours: "खूप जास्त विनंत्या झाल्या आहेत. {n} तासांनी पुन्हा प्रयत्न करा.",
  failed: "काहीतरी चूक झाली. कृपया पुन्हा प्रयत्न करा.",
  notSetUp: "ही सुविधा अजून सुरू झालेली नाही. कृपया प्रकल्प टीमशी संपर्क साधा.",

  enterOtp: "6 अंकी OTP लिहा.",
  badOtp: "हा OTP चुकीचा आहे किंवा त्याची मुदत संपली आहे. तो तपासा, किंवा नवा OTP मागवा.",
  wrongOtp: "OTP चुकीचा आहे.",
  tooManyTries: "खूप वेळा चुकीचा OTP लिहिला गेला. नवा OTP मागवा.",
  anotherTry: "आणखी एक प्रयत्न सध्या सुरू आहे. कृपया पुन्हा प्रयत्न करा.",
  otpNotSent: "OTP पाठवता आला नाही. एक मिनिट थांबून पुन्हा प्रयत्न करा.",
  otpNotSentTo: "OTP पाठवता आला नाही. तुमचा ईमेल पत्ता तपासा, आणि एक मिनिट थांबून पुन्हा प्रयत्न करा.",

  enterId: "तुमचा SIDH ID, नोंदणी ID किंवा मोबाईल नंबर लिहा.",
  enterIdAndOtp: "तुमचा SIDH ID आणि 6 अंकी OTP लिहा.",
  enterPin: "तुमचा 6 अंकी PIN लिहा.",
  noMatch:
    "ही माहिती या पोर्टलवरील कोणत्याही खात्याशी जुळत नाही. तुमचा मोबाईल नंबर दुसऱ्या खात्यातही असेल, तर तुमचा SIDH ID किंवा नोंदणी ID लिहा.",
  reviewerNeedsOtp: "परीक्षकांच्या लॉग इनसाठी OTP आवश्यक आहे, आणि OTP पाठवण्याची सुविधा अजून सुरू झालेली नाही.",
  cannotSendOtp: "आम्ही या खात्यावर OTP पाठवू शकत नाही. कृपया प्रकल्प टीमशी संपर्क साधा.",
  resetNeedsOtp: "PIN फक्त OTP वापरूनच बदलता येतो, आणि OTP पाठवण्याची सुविधा अजून सुरू झालेली नाही. कृपया प्रकल्प टीमशी संपर्क साधा.",

  pinDigits: "6 अंकी PIN निवडा.",
  pinTooEasy: "या PIN चा अंदाज लावणे खूप सोपे आहे. सारखे अंक, क्रमाने येणारे अंक किंवा तुमच्या मोबाईल नंबरचा भाग वापरू नका.",

  chooseRole: "उमेदवार किंवा नियोक्ता निवडा.",
  agreeToTerms: "नोंदणीसाठी वापराच्या अटी आणि गोपनीयतेची माहिती यांना सहमती द्या.",
  fullName: "तुमचे पूर्ण नाव लिहा.",
  mobile: "10 अंकी भारतीय मोबाईल नंबर लिहा.",
  email: "योग्य ईमेल पत्ता लिहा.",
  state: "यादीतून राज्य निवडा.",
  district: "तुमचा जिल्हा लिहा.",
  sector: "यादीतून क्षेत्र निवडा.",
  secondaryMobile: "दुसरा संपर्क क्रमांक 10 अंकी भारतीय मोबाईल नंबर असावा.",
  secondarySame: "दुसरा संपर्क क्रमांक तुमच्या स्वतःच्या नंबरपेक्षा वेगळा असावा.",
  companyName: "तुमच्या कंपनीचे नाव लिहा.",
  registrationType: "यादीतून नोंदणीचा प्रकार निवडा.",
  gstin: "15 अक्षरे आणि अंकांचा GSTIN लिहा, जसे 27ABCDE1234F1Z5.",
  cin: "21 अक्षरे आणि अंकांचा CIN लिहा, जसे U12345MH2020PTC123456.",
  udyam: "उद्यम क्रमांक लिहा, जसे UDYAM-MH-01-1234567.",
  otherNumber: "3 ते 50 अक्षरे आणि अंकांचा नोंदणी क्रमांक लिहा.",
  trainingProvider: "तुमच्या प्रशिक्षण संस्थेचे नाव लिहा.",
  qualification: "तुमची शैक्षणिक पात्रता निवडा.",
  trainingStatus: "तुमच्या प्रशिक्षणाची स्थिती निवडा.",
  employmentStatus: "तुमच्या रोजगाराची स्थिती निवडा.",
  registrationBusy: "सध्या खूप जास्त नोंदण्या होत आहेत. कृपया एका तासाने पुन्हा प्रयत्न करा.",
  alreadyRegistered: "हा मोबाईल नंबर या भूमिकेसाठी आधीच नोंदणीकृत आहे. कृपया लॉग इन करा.",
};

const MESSAGES: Record<Locale, Messages> = { en, hi, mr };

export const authMessage = (locale: Locale, key: AuthMessageKey, n?: number) => MESSAGES[locale][key].replace("{n}", String(n));
