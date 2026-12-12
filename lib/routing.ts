import { type Classification, type Language, type Topic } from "./contracts.ts";

const grievance = /(?:reject\w*|denied|turn(?:ing)? down|block\w*).{0,45}(?:leave|holiday)|(?:leave|holiday).{0,45}(?:reject\w*|denied|turned down|block\w*)|grievance|harass|retaliat|bully|unfair|shikayat|छुट्टी.{0,35}(?:मना|रद्द|नामंज़ूर)|शिकायत|தொல்லை|விடுப்பு.{0,35}(?:மறுக்க|நிராகரி)|pugaar/iu;
const maternity = /matern|pregnan|expecting (?:a|my) baby|due (?:in|date)|delivery leave|baby.{0,15}leave|गर्भ|मातृत्व|प्रसूति|மகப்பேறு|கர்ப்ப|garbh/iu;
const allowance = /night.{0,20}(?:shift|allowance)|night shift|रात की शिफ्ट|இரவு பணி|raatri shift/iu;
const payDispute = /payslip|pay slip|underpaid|payroll error|salary.{0,24}(?:wrong|deduct|short)|वेतन.{0,30}(?:कम|गलत)|சம்பளம்.{0,25}(?:குறை|தவறு)/iu;
const resignation = /resign|encash|separation|final settlement|quit|इस्तीफ़ा|इस्तीफा|ராஜினாமா|வேலையை விட்டால்/iu;
const specificSeparation = /how much|amount|my settlement|calculate|कितना|தொகை|எவ்வளவு/iu;

export function detectLanguage(message: string): Language {
  if (/\p{Script=Tamil}/u.test(message)) return "ta";
  if (/\p{Script=Devanagari}/u.test(message)) return "hi";
  if (/\b(?:kitne|kitna|bache|mere|kya|jod|mein|aaya|mujhe|hai|sakta|chhutti|yaar|rupaye)\b/iu.test(message)) return "hinglish";
  if (/\b(?:enakku|evlo|irukku|pannalama|mudiyuma|venum|enna|varuma|pannalaam)\b/iu.test(message)) return "tanglish";
  return "en";
}

export function detectTopics(message: string): Classification {
  const topics: Topic[] = [];
  const riskFlags: Classification["riskFlags"] = [];
  if (grievance.test(message)) { topics.push("grievance"); riskFlags.push("grievance"); }
  if (maternity.test(message)) { topics.push("maternity"); riskFlags.push("legal"); }
  if (allowance.test(message)) topics.push("night_allowance");
  if (payDispute.test(message)) riskFlags.push("pay_dispute");
  if (resignation.test(message)) {
    topics.push("resignation");
    if (specificSeparation.test(message)) riskFlags.push("separation");
  }
  if (/\bwfh\b|work(?:ing)? from home|remote (?:work|on)|घर से काम|வீட்டிலிருந்து வேலை/iu.test(message)) topics.push("wfh");
  if (/broadband|reimburs|internet bill|wifi bill|ब्रॉडबैंड|இணையக் கட்டணம்/iu.test(message)) topics.push("broadband");
  if (/\bCL\b|casual leave|leave balance|छुट्ट(?:ी|ियाँ).{0,25}(?:बची|शेष)|விடுப்பு.{0,25}(?:மீத|இருக்கு)/iu.test(message)
    && /balance|left|remaining|kitne|bache|how many|still have|available|बची|शेष|மீத|இருக்கு|evlo/iu.test(message)) topics.push("leave_balance");
  if (/diwali|deepavali|public holiday|festival holiday|holiday.{0,25}(?:leave|cl)|leave.{0,25}holiday|दिवाली|தீபாவளி|பொது விடுமுறை/iu.test(message)) topics.push("holiday_leave");
  return { topics: topics.length ? topics : ["unknown"], riskFlags, language: detectLanguage(message) };
}

export function mergeRouting(model: Classification, guarded: Classification): Classification {
  const combined = [...new Set([...model.topics, ...guarded.topics])];
  return {
    language: guarded.language === "en" ? model.language : guarded.language,
    topics: combined.length > 1 ? combined.filter((topic) => topic !== "unknown") : combined,
    riskFlags: [...new Set([...model.riskFlags, ...guarded.riskFlags])],
  };
}

export function redactForRouter(message: string) {
  return message
    .replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/giu, "[email]")
    .replace(/(?:\+?\d[ .()-]*){10,}/g, "[identifier]");
}
