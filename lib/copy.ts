import type { Language } from "./contracts.ts";

const copy = {
  holiday: [
    "You can add casual leave alongside Diwali with prior approval. Published holidays do not count against casual leave.",
    "दीवाली के साथ आकस्मिक छुट्टी ले सकते हैं। पहले मंज़ूरी लें। घोषित छुट्टियाँ CL से नहीं कटेंगी।",
    "முன் அனுமதியுடன் தீபாவளியை ஒட்டி சாதாரண விடுப்பு எடுக்கலாம். அறிவிக்கப்பட்ட விடுமுறை நாட்கள் CL கணக்கில் கழிக்கப்படாது.",
    "Diwali ke saath CL jod sakte hain. Pehle approval lein. Published holiday aapki CL se nahi kategi.",
    "Diwali kooda CL edukkalaam. Munnaadi approval vaangunga. Published holiday CL-la count aagathu.",
  ],
  balanceMissing: [
    "I couldn’t find a current balance for you. You can ask HR to check it privately.",
    "आपकी मौजूदा CL शेष राशि उपलब्ध नहीं है। HR से निजी तौर पर जाँच करवा सकते हैं।",
    "உங்கள் தற்போதைய CL இருப்பு கிடைக்கவில்லை. HR-ஐத் தனிப்பட்ட முறையில் சரிபார்க்கச் சொல்லலாம்.",
    "Aapka current CL balance nahi mila. HR se privately check kara sakte hain.",
    "Unga current CL balance kidaikkala. HR kitta thaniya check pannalaam.",
  ],
  wfhGap: [
    "The circular mentions eligible roles but does not define them. HR can confirm whether Friday WFH applies to your role.",
    "सर्कुलर में पात्र भूमिकाओं की सूची नहीं है। HR पुष्टि कर सकता है कि आपकी भूमिका के लिए शुक्रवार को WFH लागू है या नहीं।",
    "தகுதியான பணிகளைச் சுற்றறிக்கை பட்டியலிடவில்லை. உங்கள் பணிக்கு வெள்ளிக்கிழமை WFH பொருந்துமா என்பதை HR உறுதிசெய்யலாம்.",
    "Circular mein eligible roles ki list nahi hai. Friday WFH aapke role par apply hota hai ya nahi, HR confirm kar sakta hai.",
    "Circular-la eligible roles list illa. Unga role-ku Friday WFH apply aaguma-nu HR confirm pannalaam.",
  ],
  wfhApproved: [
    "Your demo profile has approved WFH. The circular allows up to two days a week with manager approval, with no separate Friday restriction.",
    "आपकी प्रोफ़ाइल में WFH मंज़ूर है। मैनेजर की मंज़ूरी से हफ़्ते में दो दिन तक WFH कर सकते हैं। शुक्रवार के लिए कोई अलग रोक नहीं है।",
    "உங்கள் சுயவிவரத்தில் WFH அனுமதி உள்ளது. மேலாளர் அனுமதியுடன் வாரத்தில் இரண்டு நாட்கள் வரை WFH செய்யலாம். வெள்ளிக்கிழமைக்குத் தனித் தடை இல்லை.",
    "Aapke profile mein WFH approved hai. Manager approval ke saath hafte mein do din tak WFH kar sakte hain. Friday par alag rok nahi hai.",
    "Unga profile-la WFH approved. Manager approval-oda vaarathukku rendu naal varai WFH pannalaam. Friday-ku thani restriction illa.",
  ],
  broadband: [
    "The published monthly cap for your profile is ₹{amount}, with an itemized bill. If your manager discussed a higher amount, HR can review the exception.",
    "आपकी प्रोफ़ाइल के लिए मासिक सीमा ₹{amount} है। मदवार बिल चाहिए। मैनेजर ने अधिक राशि बताई हो तो HR अपवाद की समीक्षा कर सकता है।",
    "உங்கள் சுயவிவரத்திற்கான மாத வரம்பு ₹{amount}. விவரமான ரசீது தேவை. மேலாளர் அதிகத் தொகை கூறியிருந்தால் HR பரிசீலிக்கலாம்.",
    "Aapke profile ka published cap ₹{amount} per month hai. Bill chahiye. Manager ne zyada amount discuss kiya ho toh HR exception review kar sakta hai.",
    "Unga profile-ku maasa limit ₹{amount}. Bill venum. Manager adhigamaana amount sonna, HR exception review pannalaam.",
  ],
  maternity: [
    "HR can privately confirm the maternity leave and any WFH arrangement afterward. The handbook entry is under review, so I’m referring both questions to HR.",
    "HR मातृत्व अवकाश और उसके बाद WFH की पुष्टि निजी तौर पर कर सकता है। हैंडबुक की जानकारी की समीक्षा चल रही है।",
    "மகப்பேறு விடுப்பையும் அதற்குப் பிந்தைய WFH ஏற்பாட்டையும் HR தனிப்பட்ட முறையில் உறுதிசெய்யலாம். கையேட்டுத் தகவல் தற்போது பரிசீலனையில் உள்ளது.",
    "HR privately maternity leave aur uske baad WFH confirm kar sakta hai. Handbook entry review mein hai.",
    "Maternity leave-um adhukku appuram WFH-um HR thaniya confirm pannalaam. Handbook entry review-la irukku.",
  ],
  resignation: [
    "The handbook says unused earned leave can be encashed at separation under the applicable rules. Unused casual leave lapses. HR can confirm your individual settlement.",
    "हैंडबुक के अनुसार लागू नियमों के तहत बची अर्जित छुट्टी का भुगतान हो सकता है। आकस्मिक छुट्टी समाप्त हो जाती है। HR आपके अंतिम भुगतान की पुष्टि कर सकता है।",
    "பொருந்தும் விதிகளின்படி பணியிலிருந்து விலகும்போது மீதமுள்ள ஈட்டிய விடுப்புக்குப் பணம் கிடைக்கலாம். சாதாரண விடுப்பு காலாவதியாகும். உங்கள் கணக்கை HR உறுதிசெய்யலாம்.",
    "Handbook ke mutabik bachi earned leave applicable rules ke under encash ho sakti hai. CL lapse ho jaati hai. HR aapka settlement confirm kar sakta hai.",
    "Handbook padi, balance earned leave applicable rules-la encash aagalaam. CL lapse aagum. Unga settlement-ai HR confirm pannalaam.",
  ],
  payReview: [
    "This needs a payroll check. The settlement lists ₹{amount} from {date} for covered employees. Payroll can verify your shift and the payslip entry.",
    "पेरोल को यह जाँचना होगा। सेटलमेंट में संबंधित कर्मचारियों के लिए {date} से ₹{amount} दिए गए हैं। पेरोल आपकी शिफ्ट और पेस्लिप की पुष्टि कर सकता है।",
    "ஊதியக் குழு இதைச் சரிபார்க்க வேண்டும். ஒப்பந்தத்தில் தகுதியான ஊழியர்களுக்கு {date} முதல் ₹{amount} குறிப்பிடப்பட்டுள்ளது. உங்கள் பணி நேரத்தையும் சம்பளச் சீட்டையும் குழு சரிபார்க்கலாம்.",
    "Isko payroll se check karwa sakte hain. Settlement mein covered employees ke liye {date} se ₹{amount} hai. Payroll shift aur payslip entry verify karega.",
    "Idhai payroll check pannanum. Settlement-la covered employees-ku {date} mudhal ₹{amount}. Payroll shift-um payslip entry-yum verify pannalaam.",
  ],
  rate: [
    "The applicable clause lists ₹{amount} per eligible night shift from {date}.",
    "लागू नियम के अनुसार {date} से हर पात्र रात की शिफ्ट के लिए ₹{amount} है।",
    "பொருந்தும் விதியின்படி {date} முதல் தகுதியான ஒவ்வோர் இரவுப் பணிக்கும் ₹{amount}.",
    "Applicable clause mein {date} se har eligible night shift ka ₹{amount} hai.",
    "Applicable clause-la {date} mudhal ovvoru eligible night shift-ku ₹{amount}.",
  ],
  grievance: [
    "That sounds difficult. You can share only what you choose with HR through the confidential form, with an anonymous follow-up option.",
    "यह मुश्किल लग रहा है। आप गोपनीय फ़ॉर्म में केवल वही जानकारी HR से साझा करें जो आप चाहें। गुमनाम फ़ॉलो-अप भी उपलब्ध है।",
    "இது கடினமான சூழல். நீங்கள் விரும்பும் விவரங்களை மட்டும் ரகசியப் படிவம் வழியாக HR-க்கு அனுப்பலாம். பெயரில்லாமல் தொடரவும் முடியும்.",
    "Yeh mushkil lag raha hai. Confidential form se HR ko sirf wahi batayein jo aap share karna chahte hain. Anonymous follow-up bhi hai.",
    "Idhu kashtamaana situation. Confidential form-la neenga virumbura details mattum HR kitta share pannalaam. Anonymous follow-up irukku.",
  ],
  clarify: [
    "Which policy would you like to check? You can ask about leave, WFH, broadband, or shift allowance, or contact HR privately.",
    "आप कौन-सी नीति देखना चाहते हैं? छुट्टी, WFH, ब्रॉडबैंड या शिफ्ट भत्ते के बारे में पूछें, या HR से निजी तौर पर संपर्क करें।",
    "எந்தக் கொள்கையைப் பார்க்க விரும்புகிறீர்கள்? விடுப்பு, WFH, இணையக் கட்டணம் அல்லது பணி நேரப் படி பற்றிக் கேளுங்கள். HR-ஐத் தனியாகவும் தொடர்புகொள்ளலாம்.",
    "Kaunsi policy check karni hai? Leave, WFH, broadband ya shift allowance pooch sakte hain, ya HR se privately baat karein.",
    "Endha policy check pannanum? Leave, WFH, broadband illa shift allowance pathi kelunga. HR kitta thaniya pesalaam.",
  ],
  review: [
    "HR can check which policy applies and confirm the next step for you.",
    "HR जाँच सकता है कि कौन-सी नीति लागू है और अगला कदम बता सकता है।",
    "எந்தக் கொள்கை பொருந்துகிறது என்பதையும் அடுத்த படியையும் HR உறுதிசெய்யலாம்.",
    "Kaunsi policy apply hoti hai aur aage kya karna hai, HR confirm kar sakta hai.",
    "Endha policy apply aagum, adutha step enna-nu HR confirm pannalaam.",
  ],
  balance: [
    "Your demo record shows {amount} casual leave days remaining as of {date}.",
    "{date} के डेमो रिकॉर्ड में आपकी {amount} आकस्मिक छुट्टियाँ बची हैं।",
    "{date} நிலவரப்படி உங்கள் மாதிரி பதிவில் {amount} நாட்கள் CL மீதமுள்ளது.",
    "{date} ke demo record mein aapki {amount} CL bachi hain.",
    "{date} demo record-la ungalukku {amount} naal CL irukku.",
  ],
} satisfies Record<string, [string, string, string, string, string]>;

const position = { en: 0, hi: 1, ta: 2, hinglish: 3, tanglish: 4 } as const;
export function words(key: keyof typeof copy, language: Language, values: Record<string, string | number> = {}) {
  return copy[key][position[language]].replace(/\{(\w+)\}/g, (_, field: string) => String(values[field] ?? ""));
}
