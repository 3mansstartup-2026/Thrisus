export type SupportedLanguage = "en" | "ta" | "hi" | "te" | "ml";

export interface LanguageOption {
  code: SupportedLanguage;
  shortCode: string;
  nativeLabel: string;
  englishLabel: string;
}

const DEFAULT_LANGUAGE_OPTION: LanguageOption = {
  code: "en",
  shortCode: "EN",
  nativeLabel: "English",
  englishLabel: "English",
};

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  DEFAULT_LANGUAGE_OPTION,
  { code: "ta", shortCode: "த", nativeLabel: "தமிழ்", englishLabel: "Tamil" },
  { code: "hi", shortCode: "हि", nativeLabel: "हिन्दी", englishLabel: "Hindi" },
  { code: "te", shortCode: "తె", nativeLabel: "తెలుగు", englishLabel: "Telugu" },
  { code: "ml", shortCode: "മ", nativeLabel: "മലയാളം", englishLabel: "Malayalam" },
] as const;

export interface StorefrontTranslation {
  announcement: {
    text: string;
    changeLanguageLabel: string;
  };
  modal: {
    title: string;
    subtitle: string;
    apply: string;
    closeLabel: string;
  };
  nav: {
    newArrivals: string;
    bridalSets: string;
    necklaces: string;
    earrings: string;
    bangles: string;
    home: string;
    shop: string;
    search: string;
    wishlist: string;
    account: string;
  };
  hero: {
    pill: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
  };
  trust: {
    shipping: string;
    cod: string;
    returns: string;
    velvetBox: string;
  };
  footer: {
    vaultEyebrow: string;
    vaultTitle: string;
    vaultDesc: string;
    vaultPlaceholder: string;
    vaultCta: string;
    brandCopy: string;
    bridalInquiry: string;
    collections: string;
    careAndPolicies: string;
    languageLabel: string;
  };
}

const TRANSLATIONS: Record<SupportedLanguage, StorefrontTranslation> = {
  en: {
    announcement: {
      text: "FREE SHIPPING ACROSS INDIA • HANDCRAFTED THRISHU’S ORNAMENTS",
      changeLanguageLabel: "Change language",
    },
    modal: {
      title: "Choose your language",
      subtitle: "Select preferred display language",
      apply: "Apply",
      closeLabel: "Close language selector",
    },
    nav: {
      newArrivals: "New Arrivals",
      bridalSets: "Bridal Sets",
      necklaces: "Necklaces",
      earrings: "Earrings",
      bangles: "Bangles",
      home: "Home",
      shop: "Shop",
      search: "Search",
      wishlist: "Wishlist",
      account: "Account",
    },
    hero: {
      pill: "Festive Edit",
      title: "Jewellery That Makes Every Moment Yours",
      subtitle:
        "Handcrafted royal kundan chokers, temple harams, and pearl drops for modern celebrations.",
      primaryCta: "Shop Festive Edit",
      secondaryCta: "Explore Bridal",
    },
    trust: {
      shipping: "Free Shipping",
      cod: "Cash On Delivery",
      returns: "Easy Returns",
      velvetBox: "Royal Velvet Box",
    },
    footer: {
      vaultEyebrow: "Royal Vault",
      vaultTitle: "Join the Royal Vault",
      vaultDesc:
        "Exclusive bridal curations, early access & seasonal heirloom releases crafted in Jaipur.",
      vaultPlaceholder: "Enter your royal email address",
      vaultCta: "Claim Privilege",
      brandCopy:
        "Royal imitation adornments designed for bridal ceremonies, festive gatherings, and heirloom-inspired styling across India.",
      bridalInquiry: "Bridal Styling Inquiry",
      collections: "Collections",
      careAndPolicies: "Care & Policies",
      languageLabel: "Language:",
    },
  },
  ta: {
    announcement: {
      text: "இந்தியா முழுவதும் இலவச டெலிவரி • திரிஷுஸ் ஆர்னமெண்ட்ஸ் கைவினை ஆபரணங்கள்",
      changeLanguageLabel: "மொழியை மாற்றவும்",
    },
    modal: {
      title: "உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்",
      subtitle: "விரும்பிய காட்சி மொழியைத் தேர்ந்தெடுக்கவும்",
      apply: "பயன்படுத்து",
      closeLabel: "மொழி தேர்வியை மூடவும்",
    },
    nav: {
      newArrivals: "புதிய வரவுகள்",
      bridalSets: "மணமகள் தொகுப்புகள்",
      necklaces: "நெக்லஸ்கள்",
      earrings: "கம்மல்கள்",
      bangles: "வளையல்கள்",
      home: "முகப்பு",
      shop: "கடை",
      search: "தேடல்",
      wishlist: "விருப்பப்பட்டியல்",
      account: "கணக்கு",
    },
    hero: {
      pill: "விழாக்காலத் தொகுப்பு",
      title: "ஒவ்வொரு தருணத்தையும் உங்களுடையதாக்கும் ஆபரணங்கள்",
      subtitle:
        "நவீன கொண்டாட்டங்களுக்காக ஜெய்ப்பூர் கைவினைஞர்களால் உருவாக்கப்பட்ட குந்தன் சோக்கர்கள் மற்றும் கோயில் ஹாரங்கள்.",
      primaryCta: "விழாக்காலத் தொகுப்பு",
      secondaryCta: "மணமகள் தொகுப்பு",
    },
    trust: {
      shipping: "இலவச டெலிவரி",
      cod: "பணம் செலுத்திப் பெறுக",
      returns: "எளிய திருப்பி அனுப்புதல்",
      velvetBox: "அரச வெல்வெட் பெட்டி",
    },
    footer: {
      vaultEyebrow: "ராயல் வால்ட்",
      vaultTitle: "ராயல் வால்ட்டில் இணையுங்கள்",
      vaultDesc:
        "பிரத்யேக மணமகள் தொகுப்புகள், முன்கூட்டிய அணுகல் மற்றும் பருவகால வெளியீடுகள்.",
      vaultPlaceholder: "உங்கள் மின்னஞ்சல் முகவரியை உள்ளிடவும்",
      vaultCta: "சலுகையைப் பெறுக",
      brandCopy:
        "இந்தியா முழுவதும் மணமகள் விழாக்கள் மற்றும் பண்டிகைக் கொண்டாட்டங்களுக்காக வடிவமைக்கப்பட்ட அரச ஆபரணங்கள்.",
      bridalInquiry: "மணமகள் ஆலோசனை",
      collections: "தொகுப்புகள்",
      careAndPolicies: "பராமரிப்பு மற்றும் கொள்கைகள்",
      languageLabel: "மொழி:",
    },
  },
  hi: {
    announcement: {
      text: "पूरे भारत में निःशुल्क शिपिंग • त्रिशुज़ ऑर्नामेंट्स हस्तनिर्मित आभूषण",
      changeLanguageLabel: "भाषा बदलें",
    },
    modal: {
      title: "भाषा चुनें",
      subtitle: "पसंदीदा प्रदर्शन भाषा चुनें",
      apply: "लागू करें",
      closeLabel: "भाषा चयनकर्ता बंद करें",
    },
    nav: {
      newArrivals: "नए आगमन",
      bridalSets: "ब्राइडल सेट",
      necklaces: "हार और चोकर",
      earrings: "झुमके",
      bangles: "कंगन",
      home: "होम",
      shop: "शॉप",
      search: "खोजें",
      wishlist: "विशलिस्ट",
      account: "खाता",
    },
    hero: {
      pill: "उत्सव संस्करण",
      title: "हर पल को खास बनाने वाले शाही आभूषण",
      subtitle:
        "जयपुर के कारीगरों द्वारा हस्तनिर्मित राजपूताना कुंदन चोकर, मंदिर हार और मोती झुमके।",
      primaryCta: "उत्सव संग्रह देखें",
      secondaryCta: "दुल्हन संग्रह देखें",
    },
    trust: {
      shipping: "निःशुल्क शिपिंग",
      cod: "कैश ऑन डिलीवरी",
      returns: "सरल वापसी",
      velvetBox: "शाही मखमली बॉक्स",
    },
    footer: {
      vaultEyebrow: "रॉयल वॉल्ट",
      vaultTitle: "रॉयल वॉल्ट से जुड़ें",
      vaultDesc:
        "विशिष्ट दुल्हन संग्रह, प्रारंभिक पहुंच और जयपुर में निर्मित मौसमी विरासत डिज़ाइन।",
      vaultPlaceholder: "अपना ईमेल पता दर्ज करें",
      vaultCta: "विशेषाधिकार प्राप्त करें",
      brandCopy:
        "पूरे भारत में शादी समारोहों, उत्सवों और शाही स्टाइलिंग के लिए बनाए गए उत्कृष्ट आभूषण।",
      bridalInquiry: "ब्राइडल स्टाइलिंग पूछताछ",
      collections: "संग्रह",
      careAndPolicies: "देखभाल और नीतियां",
      languageLabel: "भाषा:",
    },
  },
  te: {
    announcement: {
      text: "భారతదేశం అంతటా ఉచిత షిప్పింగ్ • త్రిషుస్ ఆర్నమెంట్స్ హస్తకళా ఆభరణాలు",
      changeLanguageLabel: "భాషను మార్చండి",
    },
    modal: {
      title: "మీ భాషను ఎంచుకోండి",
      subtitle: "ప్రాధాన్య ప్రదర్శన భాషను ఎంచుకోండి",
      apply: "వర్తింపజేయి",
      closeLabel: "భాష ఎంపికను మూసివేయండి",
    },
    nav: {
      newArrivals: "కొత్త కలెక్షన్",
      bridalSets: "బ్రైడల్ సెట్స్",
      necklaces: "హారాలు",
      earrings: "చెవిపోగులు",
      bangles: "గాజులు",
      home: "హోమ్",
      shop: "షాప్",
      search: "శోధన",
      wishlist: "విష్‌లిస్ట్",
      account: "ఖాతా",
    },
    hero: {
      pill: "పండుగ ప్రత్యేకత",
      title: "ప్రతి క్షణాన్ని మీ సొంతం చేసే రాజ ఆభరణాలు",
      subtitle:
        "ఆధునిక వేడుకల కోసం జైపూర్ కళాకారులు రూపొందించిన కుందన్ చోకర్లు, టెంపుల్ హారాలు మరియు ముత్యాల జుంకాలు.",
      primaryCta: "పండుగ కలెక్షన్ చూడండి",
      secondaryCta: "బ్రైడల్ కలెక్షన్",
    },
    trust: {
      shipping: "ఉచిత షిప్పింగ్",
      cod: "క్యాష్ ఆన్ డెలివరీ",
      returns: "సులభ రిటర్న్స్",
      velvetBox: "రాయల్ వెల్వెట్ బాక్స్",
    },
    footer: {
      vaultEyebrow: "రాయల్ వాల్ట్",
      vaultTitle: "రాయల్ వాల్ట్‌లో చేరండి",
      vaultDesc:
        "ప్రత్యేక వధువు ఆభరణాల సేకరణలు మరియు సీజనల్ డిజైన్ల ముందస్తు యాక్సెస్.",
      vaultPlaceholder: "మీ ఇమెయిల్ చిరునామాను నమోదు చేయండి",
      vaultCta: "ప్రత్యేకతను పొందండి",
      brandCopy:
        "భారతదేశం అంతటా వివాహ వేడుకలు మరియు పండుగల కోసం రూపొందించిన రాజ ఆభరణాలు.",
      bridalInquiry: "బ్రైడల్ స్టైలింగ్ విచారణ",
      collections: "కలెక్షన్లు",
      careAndPolicies: "సంరక్షణ & విధానాలు",
      languageLabel: "భాష:",
    },
  },
  ml: {
    announcement: {
      text: "ഇന്ത്യയിലുടനീളം സൗജന്യ ഷിപ്പിംഗ് • ത്രിഷൂസ് ഓർണമെന്റ്സ് കരകൗശല ആഭരണങ്ങൾ",
      changeLanguageLabel: "ഭാഷ മാറ്റുക",
    },
    modal: {
      title: "നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക",
      subtitle: "ഇഷ്ടപ്പെട്ട ഡിസ്പ്ലേ ഭാഷ തിരഞ്ഞെടുക്കുക",
      apply: "പ്രയോഗിക്കുക",
      closeLabel: "ഭാഷാ തിരഞ്ഞെടുപ്പ് അടയ്ക്കുക",
    },
    nav: {
      newArrivals: "പുതിയ ശേഖരം",
      bridalSets: "ബ്രൈഡൽ സെറ്റുകൾ",
      necklaces: "മാലകൾ",
      earrings: "കമ്മലുകൾ",
      bangles: "വളകൾ",
      home: "ഹോം",
      shop: "ഷോപ്പ്",
      search: "തിരയുക",
      wishlist: "വിഷ്‌ലിസ്റ്റ്",
      account: "അക്കൗണ്ട്",
    },
    hero: {
      pill: "ഉത്സവ ശേഖരം",
      title: "ഓരോ നിമിഷവും നിങ്ങളുടേതാക്കുന്ന ആഭരണങ്ങൾ",
      subtitle:
        "ആധുനിക ആഘോഷങ്ങൾക്കായി ജയ്പൂർ കലാകാരന്മാർ ഒരുക്കിയ കുന്ദൻ ചോക്കറുകളും ടെമ്പിൾ ഹാരങ്ങളും.",
      primaryCta: "ഉത്സവ ശേഖരം കാണുക",
      secondaryCta: "ബ്രൈഡൽ ശേഖരം",
    },
    trust: {
      shipping: "സൗജന്യ ഷിപ്പിംഗ്",
      cod: "ക്യാഷ് ഓൺ ഡെലിവറി",
      returns: "എളുപ്പമുള്ള റിട്ടേൺ",
      velvetBox: "റോയൽ വെൽവെറ്റ് ബോക്സ്",
    },
    footer: {
      vaultEyebrow: "റോയൽ വോൾട്ട്",
      vaultTitle: "റോയൽ വോൾട്ടിൽ ചേരൂ",
      vaultDesc:
        "പ്രത്യേക ബ്രൈഡൽ ശേഖരങ്ങളും ആദ്യകാല പ്രവേശനവും സീസണൽ ഡിസൈനുകളും.",
      vaultPlaceholder: "നിങ്ങളുടെ ഇമെയിൽ വിലാസം നൽകുക",
      vaultCta: "ആനുകൂല്യം നേടുക",
      brandCopy:
        "ഇന്ത്യയിലുടനീളമുള്ള വിവാഹ ആഘോഷങ്ങൾക്കും ഉത്സവങ്ങൾക്കുമായി ഒരുക്കിയ രാജകീയ ആഭരണങ്ങൾ.",
      bridalInquiry: "ബ്രൈഡൽ സ്റ്റൈലിംഗ് അന്വേഷണം",
      collections: "ശേഖരങ്ങൾ",
      careAndPolicies: "പരിപാലനവും നയങ്ങളും",
      languageLabel: "ഭാഷ:",
    },
  },
};

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return (
    value === "en" ||
    value === "ta" ||
    value === "hi" ||
    value === "te" ||
    value === "ml"
  );
}

export function getLanguageOption(lang: SupportedLanguage): LanguageOption {
  return (
    LANGUAGE_OPTIONS.find((item) => item.code === lang) ?? DEFAULT_LANGUAGE_OPTION
  );
}

export function getTranslation(lang: SupportedLanguage): StorefrontTranslation {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}
