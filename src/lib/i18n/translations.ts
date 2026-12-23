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
  catalog: {
    filters: string;
    sortLabel: string;
    creationSingular: string;
    creationPlural: string;
    buyNow: string;
    opening: string;
    addToBag: string;
    added: string;
    outOfStock: string;
    off: string;
    newBadge: string;
    limitedBadge: string;
    bestsellerBadge: string;
    sortFeatured: string;
    sortNewest: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
  };
  cart: {
    title: string;
    subtitle: string;
    accountBag: string;
    previewBag: string;
    guestBag: string;
    velvetRibbon: string;
    stepBag: string;
    stepDelivery: string;
    stepPayment: string;
    emptyTitle: string;
    emptyDesc: string;
    browseCollections: string;
    unitPrice: string;
    inStock: string;
    onlyLeft: string;
    outOfStock: string;
    remove: string;
    orderEstimate: string;
    items: string;
    promoLabel: string;
    promoPlaceholder: string;
    promoApply: string;
    promoChecking: string;
    usePromo: string;
    subtotal: string;
    shippingEstimate: string;
    freeShippingUnlocked: string;
    taxes: string;
    taxesInclusive: string;
    estimatedPayable: string;
    proceedToCheckout: string;
    promoRequiredError: string;
    promoInvalidError: string;
    qtyUpdateError: string;
    removeError: string;
    networkError: string;
  };
  checkout: {
    title: string;
    subtitleAuth: string;
    subtitleGuest: string;
    stepBag: string;
    stepDelivery: string;
    stepPayment: string;
    velvetUnlocked: string;
    applyCoupon: string;
    promoCodeOptional: string;
    estimatedSubtotal: string;
    continueToDelivery: string;
    deliveryAddress: string;
    signInSaved: string;
    newDeliveryAddress: string;
    recipientName: string;
    mobileNumber: string;
    addressLine1: string;
    addressLine2: string;
    pinCode: string;
    city: string;
    state: string;
    editBag: string;
    verifyingAddress: string;
    continueToPayment: string;
    orderSavingsSummary: string;
    editAddress: string;
    itemSubtotal: string;
    discount: string;
    shipping: string;
    free: string;
    codHandlingFee: string;
    taxes: string;
    taxesInclusive: string;
    totalPayable: string;
    reserveStock: string;
    lockingStock: string;
    choosePaymentMethod: string;
    prepaidOnline: string;
    cashOnDelivery: string;
    confirmingCod: string;
    placeCodOrder: string;
    preparingPayment: string;
    retryPayment: string;
    paySecurely: string;
    unableCreateOrder: string;
    trustSsl: string;
    trustPlating: string;
    trustExchange: string;
  };
}

const EN_CATALOG: StorefrontTranslation["catalog"] = {
  filters: "Filters",
  sortLabel: "Sort products",
  creationSingular: "creation",
  creationPlural: "creations",
  buyNow: "Buy Now",
  opening: "Opening...",
  addToBag: "Add to Bag",
  added: "Added ✓",
  outOfStock: "Out of Stock",
  off: "OFF",
  newBadge: "NEW",
  limitedBadge: "LIMITED",
  bestsellerBadge: "BESTSELLER",
  sortFeatured: "Featured",
  sortNewest: "Newest",
  sortPriceAsc: "Price: Low to High",
  sortPriceDesc: "Price: High to Low",
};

const EN_CART: StorefrontTranslation["cart"] = {
  title: "Your Shopping Bag",
  subtitle:
    "Server-verified prices and live availability. No inventory is locked until you confirm a checkout quote.",
  accountBag: "Account Bag",
  previewBag: "Preview Bag",
  guestBag: "Guest Bag",
  velvetRibbon: "Complimentary handcrafted royal velvet chest included",
  stepBag: "1. Bag",
  stepDelivery: "2. Delivery & Quote",
  stepPayment: "3. Payment & Order",
  emptyTitle: "Your bag is empty",
  emptyDesc:
    "Discover crafted bridal chokers, temple harams, bangles, and festive earrings.",
  browseCollections: "Browse Collections",
  unitPrice: "Unit price",
  inStock: "In stock",
  onlyLeft: "left",
  outOfStock: "Out of stock / insufficient availability",
  remove: "Remove",
  orderEstimate: "Order Estimate",
  items: "item(s)",
  promoLabel: "Royal Privilege / Promo Code",
  promoPlaceholder: "e.g. FESTIVE10",
  promoApply: "Apply",
  promoChecking: "Checking...",
  usePromo: "Use",
  subtotal: "Item Subtotal",
  shippingEstimate: "Shipping Estimate",
  freeShippingUnlocked: "Free shipping unlocked",
  taxes: "Taxes",
  taxesInclusive: "Inclusive of all taxes",
  estimatedPayable: "Estimated Payable",
  proceedToCheckout: "Proceed to Checkout",
  promoRequiredError: "Enter a promo code to apply.",
  promoInvalidError: "Unable to apply promo code.",
  qtyUpdateError: "Unable to update bag quantity.",
  removeError: "Unable to remove item.",
  networkError: "Network error while updating bag.",
};

const EN_CHECKOUT: StorefrontTranslation["checkout"] = {
  title: "Express Checkout",
  subtitleAuth:
    "Select a saved address or enter delivery details for a server-verified quote.",
  subtitleGuest: "Server-verified INR pricing • Insured royal dispatch",
  stepBag: "Bag",
  stepDelivery: "Delivery",
  stepPayment: "Payment",
  velvetUnlocked: "Complimentary Royal Velvet Jewellery Box unlocked!",
  applyCoupon: "Apply Coupon / Privilege",
  promoCodeOptional: "Promo code (optional)",
  estimatedSubtotal: "Estimated Subtotal",
  continueToDelivery: "Continue to Delivery →",
  deliveryAddress: "Delivery Address",
  signInSaved: "Sign in for saved addresses",
  newDeliveryAddress: "Enter a new delivery address",
  recipientName: "Recipient full name",
  mobileNumber: "Mobile number",
  addressLine1: "House / Flat / Street address",
  addressLine2: "Apartment / Landmark (optional)",
  pinCode: "6-digit PIN code",
  city: "City / Town",
  state: "State / Union Territory",
  editBag: "← Edit Bag",
  verifyingAddress: "Verifying Address...",
  continueToPayment: "Continue to Payment →",
  orderSavingsSummary: "Order & Savings Summary",
  editAddress: "← Edit Address",
  itemSubtotal: "Item Subtotal",
  discount: "Discount",
  shipping: "Shipping",
  free: "Free",
  codHandlingFee: "COD Handling Fee",
  taxes: "Taxes",
  taxesInclusive: "Inclusive of all taxes",
  totalPayable: "Total Payable",
  reserveStock: "Reserve Stock for 15 Minutes",
  lockingStock: "Locking Stock...",
  choosePaymentMethod: "Choose Payment Method",
  prepaidOnline: "Prepaid Online (UPI / Cards / NetBanking)",
  cashOnDelivery: "Cash on Delivery",
  confirmingCod: "Confirming COD Order...",
  placeCodOrder: "Place COD Order",
  preparingPayment: "Preparing Payment...",
  retryPayment: "Retry Payment",
  paySecurely: "Pay Securely",
  unableCreateOrder: "Unable to create order right now.",
  trustSsl: "🔒 256-Bit SSL Encrypted",
  trustPlating: "✨ 1.5μ Anti-Tarnish Certified",
  trustExchange: "🔄 7-Day Easy Exchange",
};

const TA_CATALOG: StorefrontTranslation["catalog"] = {
  filters: "வடிகட்டிகள்",
  sortLabel: "பொருட்களை வரிசைப்படுத்து",
  creationSingular: "வடிவமைப்பு",
  creationPlural: "வடிவமைப்புகள்",
  buyNow: "உடனே வாங்குக",
  opening: "திறக்கிறது...",
  addToBag: "பையில் சேர்",
  added: "சேர்க்கப்பட்டது ✓",
  outOfStock: "கையிருப்பில் இல்லை",
  off: "தள்ளுபடி",
  newBadge: "புதியது",
  limitedBadge: "குறைந்த அளவு",
  bestsellerBadge: "அதிக விற்பனை",
  sortFeatured: "சிறப்புத் தொகுப்பு",
  sortNewest: "புதிய வரவுகள்",
  sortPriceAsc: "விலை: குறைவு முதல் அதிகம்",
  sortPriceDesc: "விலை: அதிகம் முதல் குறைவு",
};

const TA_CART: StorefrontTranslation["cart"] = {
  title: "உங்கள் ஷாப்பிங் பை",
  subtitle:
    "சர்வர் சரிபார்க்கப்பட்ட விலைகள் மற்றும் நேரடி கையிருப்பு. செக்அவுட் மேற்கோளை உறுதிசெய்யும் வரை கையிருப்பு பூட்டப்படாது.",
  accountBag: "கணக்குப் பை",
  previewBag: "முன்னோட்டப் பை",
  guestBag: "விருந்தினர் பை",
  velvetRibbon: "இலவச அரச வெல்வெட் நகைப்பெட்டி இணைக்கப்பட்டுள்ளது",
  stepBag: "1. பை",
  stepDelivery: "2. டெலிவரி & விலை",
  stepPayment: "3. கட்டணம் & ஆர்டர்",
  emptyTitle: "உங்கள் பை காலியாக உள்ளது",
  emptyDesc:
    "மணமகள் சோக்கர்கள், கோயில் ஹாரங்கள், வளையல்கள் மற்றும் பண்டிகைக் கம்மல்களைப் பாருங்கள்.",
  browseCollections: "தொகுப்புகளைப் பார்க்கவும்",
  unitPrice: "ஒரு பொருளின் விலை",
  inStock: "கையிருப்பில் உள்ளது",
  onlyLeft: "மட்டுமே உள்ளன",
  outOfStock: "கையிருப்பில் இல்லை / போதிய அளவு இல்லை",
  remove: "நீக்கு",
  orderEstimate: "ஆர்டர் மதிப்பீடு",
  items: "பொருள்(கள்)",
  promoLabel: "ராயல் சலுகை / புரோமோ குறியீடு",
  promoPlaceholder: "உ.ம். FESTIVE10",
  promoApply: "பயன்படுத்து",
  promoChecking: "சரிபார்க்கிறது...",
  usePromo: "பயன்படுத்து",
  subtotal: "பொருட்கள் கூட்டுத்தொகை",
  shippingEstimate: "டெலிவரி கட்டணம்",
  freeShippingUnlocked: "இலவச டெலிவரி கிடைத்தது",
  taxes: "வரிகள்",
  taxesInclusive: "அனைத்து வரிகளும் அடங்கும்",
  estimatedPayable: "செலுத்த வேண்டிய மதிப்பீடு",
  proceedToCheckout: "செக்அவுட் செய்ய தொடரவும்",
  promoRequiredError: "பயன்படுத்த புரோமோ குறியீட்டை உள்ளிடவும்.",
  promoInvalidError: "புரோமோ குறியீட்டைப் பயன்படுத்த முடியவில்லை.",
  qtyUpdateError: "பையின் எண்ணிக்கையைப் புதுப்பிக்க முடியவில்லை.",
  removeError: "பொருளை நீக்க முடியவில்லை.",
  networkError: "பையைப் புதுப்பிப்பதில் நெட்வொர்க் பிழை ஏற்பட்டது.",
};

const TA_CHECKOUT: StorefrontTranslation["checkout"] = {
  title: "விரைவு செக்அவுட்",
  subtitleAuth:
    "சரிபார்க்கப்பட்ட விலையைப் பெற சேமித்த முகவரியைத் தேர்ந்தெடுக்கவும் அல்லது புதிய முகவரியை உள்ளிடவும்.",
  subtitleGuest: "சர்வர் சரிபார்க்கப்பட்ட INR விலை • காப்பீடு செய்யப்பட்ட டெலிவரி",
  stepBag: "பை",
  stepDelivery: "டெலிவரி",
  stepPayment: "கட்டணம்",
  velvetUnlocked: "இலவச அரச வெல்வெட் நகைப்பெட்டி கிடைத்தது!",
  applyCoupon: "கூப்பன் / சலுகையைப் பயன்படுத்துக",
  promoCodeOptional: "புரோமோ குறியீடு (விருப்பத்திற்குரியது)",
  estimatedSubtotal: "மதிப்பிடப்பட்ட கூட்டுத்தொகை",
  continueToDelivery: "டெலிவரிக்குத் தொடரவும் →",
  deliveryAddress: "டெலிவரி முகவரி",
  signInSaved: "சேமித்த முகவரிகளுக்கு உள்நுழையவும்",
  newDeliveryAddress: "புதிய டெலிவரி முகவரியை உள்ளிடவும்",
  recipientName: "பெறுநரின் முழுப் பெயர்",
  mobileNumber: "கைபேசி எண்",
  addressLine1: "வீடு / அடுக்குமாடி / தெரு முகவரி",
  addressLine2: "அடையாள இடம் (விருப்பத்திற்குரியது)",
  pinCode: "6 இலக்க பின்கோடு",
  city: "நகரம் / ஊர்",
  state: "மாநிலம் / யூனியன் பிரதேசம்",
  editBag: "← பையைத் திருத்துக",
  verifyingAddress: "முகவரி சரிபார்க்கப்படுகிறது...",
  continueToPayment: "கட்டணத்திற்குத் தொடரவும் →",
  orderSavingsSummary: "ஆர்டர் & சேமிப்பு சுருக்கம்",
  editAddress: "← முகவரியைத் திருத்துக",
  itemSubtotal: "பொருட்கள் கூட்டுத்தொகை",
  discount: "தள்ளுபடி",
  shipping: "டெலிவரி",
  free: "இலவசம்",
  codHandlingFee: "COD கையாளுதல் கட்டணம்",
  taxes: "வரிகள்",
  taxesInclusive: "அனைத்து வரிகளும் அடங்கும்",
  totalPayable: "மொத்த செலுத்த வேண்டிய தொகை",
  reserveStock: "15 நிமிடங்களுக்கு கையிருப்பை முன்பதிவு செய்க",
  lockingStock: "கையிருப்பு முன்பதிவு செய்யப்படுகிறது...",
  choosePaymentMethod: "கட்டண முறையைத் தேர்ந்தெடுக்கவும்",
  prepaidOnline: "ஆன்லைன் கட்டணம் (UPI / கார்டு / நெட்பேங்கிங்)",
  cashOnDelivery: "பணம் செலுத்திப் பெறுக (COD)",
  confirmingCod: "COD ஆர்டர் உறுதிசெய்யப்படுகிறது...",
  placeCodOrder: "COD ஆர்டர் செய்க",
  preparingPayment: "கட்டணம் தயாராகிறது...",
  retryPayment: "மீண்டும் பணம் செலுத்துக",
  paySecurely: "பாதுகாப்பாகச் செலுத்துக",
  unableCreateOrder: "தற்போது ஆர்டரை உருவாக்க முடியவில்லை.",
  trustSsl: "🔒 256-பிட் SSL பாதுகாப்பு",
  trustPlating: "✨ 1.5μ கறைதடுப்பு சான்றளிக்கப்பட்டது",
  trustExchange: "🔄 7-நாள் எளிய மாற்றம்",
};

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
    catalog: EN_CATALOG,
    cart: EN_CART,
    checkout: EN_CHECKOUT,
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
    catalog: TA_CATALOG,
    cart: TA_CART,
    checkout: TA_CHECKOUT,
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
    catalog: EN_CATALOG,
    cart: EN_CART,
    checkout: EN_CHECKOUT,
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
    catalog: EN_CATALOG,
    cart: EN_CART,
    checkout: EN_CHECKOUT,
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
    catalog: EN_CATALOG,
    cart: EN_CART,
    checkout: EN_CHECKOUT,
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
