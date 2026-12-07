export type Locale = "en" | "hi" | "ar";

const DICTIONARY: Record<Locale, Record<string, string>> = {
  en: {
    brand_tagline: "Your AI Real Estate Agent. No Unnecessary Brokers.",
    hero_title_1: "Find Your Next Home.",
    hero_title_2: "Let AI Handle the Search.",
    hero_subtitle:
      "Buy, rent, or list properties across India and Dubai. Your AI real estate agent searches live verified listings, compares trade-offs, and connects you directly with property owners.",
    cta_ai: "Talk to AI Agent",
    cta_explore: "Explore Properties",
    nav_explore: "Explore",
    nav_ai: "AI Assistant",
    nav_compare: "Compare",
    nav_messages: "Messages",
    nav_signin: "Sign In",
    ask_ai: "Ask AI Agent",
    rent_property: "Rent Property",
    buy_property: "Buy Property",
    search_verified: "Search Verified Listings",
  },
  hi: {
    brand_tagline: "आपका AI प्रॉपर्टी एजेंट। बिना किसी ब्रोकर के।",
    hero_title_1: "अपना अगला घर खोजें।",
    hero_title_2: "सर्च AI पर छोड़ दें।",
    hero_subtitle:
      "भारत और दुबई में प्रॉपर्टी खरीदें, किराए पर लें या लिस्ट करें। आपका AI रियल एस्टेट एजेंट लाइव वेरिफाइड प्रॉपर्टी खोजता है और आपको सीधे मालिकों से जोड़ता है।",
    cta_ai: "AI एजेंट से बात करें",
    cta_explore: "प्रॉपर्टी देखें",
    nav_explore: "खोजें",
    nav_ai: "AI सहायक",
    nav_compare: "तुलना",
    nav_messages: "संदेश",
    nav_signin: "लॉग इन",
    ask_ai: "AI से पूछें",
    rent_property: "किराए पर लें",
    buy_property: "खरीदें",
    search_verified: "वेरिफाइड लिस्टिंग देखें",
  },
  ar: {
    brand_tagline: "وكيلك العقاري بالذكاء الاصطناعي. بدون وسطاء غير ضروريين.",
    hero_title_1: "اعثر على منزلك القادم.",
    hero_title_2: "دع الذكاء الاصطناعي يتولى البحث.",
    hero_subtitle:
      "اشترِ أو استأجر أو أعلن عن عقارك في دبي والإمارات والهند. يبحث وكيلك الذكي في العقارات الموثقة ويصلك مباشرة بالملّاك.",
    cta_ai: "تحدث مع الوكيل الذكي",
    cta_explore: "استكشف العقارات",
    nav_explore: "استكشاف",
    nav_ai: "المساعد الذكي",
    nav_compare: "مقارنة",
    nav_messages: "الرسائل",
    nav_signin: "تسجيل الدخول",
    ask_ai: "اسأل المساعد",
    rent_property: "للإيجار",
    buy_property: "للشراء",
    search_verified: "ابحث في العقارات الموثقة",
  },
};

export function translate(locale: Locale, key: string): string {
  return DICTIONARY[locale]?.[key] || DICTIONARY.en[key] || key;
}
