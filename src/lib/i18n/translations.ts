export type SupportedLanguage = "en" | "ta" | "hi" | "te" | "ml" | "kn";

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
  { code: "kn", shortCode: "ಕ", nativeLabel: "ಕನ್ನಡ", englishLabel: "Kannada" },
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
  auth: {
    memberAccess: string;
    signInHeading: string;
    signInBadge: string;
    signInLead: string;
    signUpHeading: string;
    signUpBadge: string;
    signUpLead: string;
    privilegeWishlistTitle: string;
    privilegeWishlistDesc: string;
    privilegeTrackingTitle: string;
    privilegeTrackingDesc: string;
    privilegeCheckoutTitle: string;
    privilegeCheckoutDesc: string;
    sessionExpiredAlert: string;
    callbackFailedAlert: string;
    signInMethodLabel: string;
    phoneOtpTab: string;
    emailTab: string;
    mobileLabel: string;
    sendPhoneOtp: string;
    sendingOtp: string;
    emailLabel: string;
    passwordLabel: string;
    forgotPassword: string;
    sending: string;
    showPassword: string;
    hidePassword: string;
    signInBtn: string;
    signingIn: string;
    signInEmailOtp: string;
    orSignInEmail: string;
    orUsePhoneOtp: string;
    newCustomer: string;
    createAccountLink: string;
    fullNameLabel: string;
    verificationMethod: string;
    verifyPhonePrimary: string;
    verifyEmailOption: string;
    agreeWith: string;
    termsLink: string;
    andText: string;
    privacyLink: string;
    switchToEmail: string;
    createAccountBtn: string;
    creatingAccount: string;
    alreadyAccount: string;
    signInLink: string;
    verifyCodeTitle: string;
    verifyCodeSubtitle: string;
    emailLinkHint: string;
    verifyBtn: string;
    verifying: string;
    didntReceiveOtp: string;
    resendCode: string;
    editContactLabel: string;
    errInvalidPhone: string;
    errInvalidEmail: string;
    errInvalidName: string;
    errPasswordMin: string;
    errAgreeTerms: string;
    errEnterEmailOtp: string;
    errEnterEmailReset: string;
    errNotConfigured: string;
    errOtpLength: string;
    errEmailAlreadyExists: string;
    msgResetSent: string;
    msgOtpResent: string;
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
  velvetRibbon: "Protective cushioned packaging included with every order",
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
  freeShippingUnlocked: "Shipping calculated at checkout",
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
  velvetUnlocked: "Protective cushioned packaging included!",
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

const EN_AUTH: StorefrontTranslation["auth"] = {
  memberAccess: "MEMBER ACCESS",
  signInHeading: "Welcome Back to THRISHU’S",
  signInBadge: "Customer Sign In",
  signInLead: "Access your saved profile, delivery addresses, and wishlist.",
  signUpHeading: "Join THRISHU’S ORNAMENTS",
  signUpBadge: "Create Account",
  signUpLead: "Save delivery addresses and keep your wishlist synced across devices.",
  privilegeWishlistTitle: "Saved Wishlist",
  privilegeWishlistDesc: "Curate bridal sets & chokers across devices.",
  privilegeTrackingTitle: "Live Order Tracking",
  privilegeTrackingDesc: "Follow dispatch & velvet-box delivery updates.",
  privilegeCheckoutTitle: "Faster Checkout",
  privilegeCheckoutDesc: "Reuse verified addresses in one tap.",
  sessionExpiredAlert: "Your session has expired. Please sign in again to continue.",
  callbackFailedAlert: "Sign-in verification link expired or invalid. Please sign in again.",
  signInMethodLabel: "Sign-in method",
  phoneOtpTab: "Phone OTP (+91)",
  emailTab: "Email",
  mobileLabel: "Mobile Number (+91)",
  sendPhoneOtp: "Send Phone OTP",
  sendingOtp: "Sending OTP...",
  emailLabel: "Email Address",
  passwordLabel: "Password",
  forgotPassword: "Forgot Password?",
  sending: "Sending...",
  showPassword: "Show password",
  hidePassword: "Hide password",
  signInBtn: "Sign in",
  signingIn: "Signing in...",
  signInEmailOtp: "Sign in with Email OTP",
  orSignInEmail: "or sign in with email",
  orUsePhoneOtp: "or use quick phone OTP",
  newCustomer: "New customer?",
  createAccountLink: "Create an account",
  fullNameLabel: "Full Name",
  verificationMethod: "Verification Method",
  verifyPhonePrimary: "Verify via Phone OTP (Primary)",
  verifyEmailOption: "Verify via Email (Verification Link / OTP)",
  agreeWith: "Agree with",
  termsLink: "Terms & Conditions",
  andText: "and",
  privacyLink: "Privacy Policy",
  switchToEmail: "Switch to Email Verification",
  createAccountBtn: "Create Account",
  creatingAccount: "Creating Account...",
  alreadyAccount: "Already have an account?",
  signInLink: "Sign in",
  verifyCodeTitle: "Verify Account",
  verifyCodeSubtitle: "Enter the 6-digit OTP sent to",
  emailLinkHint:
    "Received a verification link email instead of a 6-digit code? Click the confirmation link in your inbox (check spam/junk too) to activate your account.",
  verifyBtn: "Verify",
  verifying: "Verifying...",
  didntReceiveOtp: "Didn't receive the code?",
  resendCode: "Resend code",
  editContactLabel: "Edit phone number or email",
  errInvalidPhone: "Enter a valid 10-digit Indian mobile number.",
  errInvalidEmail: "Please enter a valid email address.",
  errInvalidName: "Please enter your full name.",
  errPasswordMin: "Password must be at least 8 characters long.",
  errAgreeTerms: "Please agree with the Terms & Conditions and Privacy Policy.",
  errEnterEmailOtp: "Enter your email address first to receive an Email OTP.",
  errEnterEmailReset: "Enter your email address above to receive a password reset link.",
  errNotConfigured: "Authentication service is not configured in this environment.",
  errOtpLength: "Please enter all 6 digits of your verification code.",
  errEmailAlreadyExists:
    "An account with this email already exists and is verified. Please sign in instead, or use Forgot Password to reset your password.",
  msgResetSent: "Password reset link sent to your email address.",
  msgOtpResent: "A fresh verification code / link email has been sent.",
};

const TA_AUTH: StorefrontTranslation["auth"] = {
  memberAccess: "உறுப்பினர் அணுகல்",
  signInHeading: "திரிஷுஸ் ஆர்னமெண்ட்ஸிற்கு மீண்டும் வருக",
  signInBadge: "வாடிக்கையாளர் உள்நுழைவு",
  signInLead: "உங்கள் சேமித்த சுயவிவரம், டெலிவரி முகவரிகள் மற்றும் விருப்பப்பட்டியலை அணுகவும்.",
  signUpHeading: "திரிஷுஸ் ஆர்னமெண்ட்ஸில் இணையுங்கள்",
  signUpBadge: "கணக்கு உருவாக்கவும்",
  signUpLead: "டெலிவரி முகவரிகளைச் சேமித்து விருப்பப்பட்டியலை எல்லா சாதனங்களிலும் ஒத்திசைக்கவும்.",
  privilegeWishlistTitle: "சேமித்த விருப்பப்பட்டியல்",
  privilegeWishlistDesc: "மணமகள் தொகுப்புகளை எல்லா சாதனங்களிலும் சேமிக்கவும்.",
  privilegeTrackingTitle: "நேரடி ஆர்டர் கண்காணிப்பு",
  privilegeTrackingDesc: "பேக்கிங் மற்றும் வெல்வெட் பெட்டி டெலிவரி நிலைகளைப் பாருங்கள்.",
  privilegeCheckoutTitle: "விரைவான செக்அவுட்",
  privilegeCheckoutDesc: "சரிபார்க்கப்பட்ட முகவரிகளை ஒரே தட்டலில் பயன்படுத்தவும்.",
  sessionExpiredAlert: "உங்கள் அமர்வு காலாவதியானது. தொடர மீண்டும் உள்நுழையவும்.",
  callbackFailedAlert: "சரிபார்ப்பு இணைப்பு காலாவதியானது அல்லது தவறானது. மீண்டும் உள்நுழையவும்.",
  signInMethodLabel: "உள்நுழையும் முறை",
  phoneOtpTab: "போன் OTP (+91)",
  emailTab: "மின்னஞ்சல்",
  mobileLabel: "கைபேசி எண் (+91)",
  sendPhoneOtp: "போன் OTP அனுப்புக",
  sendingOtp: "OTP அனுப்பப்படுகிறது...",
  emailLabel: "மின்னஞ்சல் முகவரி",
  passwordLabel: "கடவுச்சொல்",
  forgotPassword: "கடவுச்சொல் மறந்ததா?",
  sending: "அனுப்பப்படுகிறது...",
  showPassword: "கடவுச்சொல்லைக் காட்டு",
  hidePassword: "கடவுச்சொல்லை மறை",
  signInBtn: "உள்நுழையவும்",
  signingIn: "உள்நுழைகிறது...",
  signInEmailOtp: "மின்னஞ்சல் OTP மூலம் உள்நுழையவும்",
  orSignInEmail: "அல்லது மின்னஞ்சல் மூலம் உள்நுழையவும்",
  orUsePhoneOtp: "அல்லது விரைவான போன் OTP பயன்படுத்தவும்",
  newCustomer: "புதிய வாடிக்கையாளரா?",
  createAccountLink: "கணக்கை உருவாக்கவும்",
  fullNameLabel: "முழுப் பெயர்",
  verificationMethod: "சரிபார்ப்பு முறை",
  verifyPhonePrimary: "போன் OTP மூலம் சரிபார்ப்பு (முதன்மை)",
  verifyEmailOption: "மின்னஞ்சல் மூலம் சரிபார்ப்பு (இணைப்பு / OTP)",
  agreeWith: "நான்",
  termsLink: "விதிமுறைகள் & நிபந்தனைகள்",
  andText: "மற்றும்",
  privacyLink: "தனியுரிமைக் கொள்கை",
  switchToEmail: "மின்னஞ்சல் சரிபார்ப்பிற்கு மாறவும்",
  createAccountBtn: "கணக்கை உருவாக்குக",
  creatingAccount: "கணக்கு உருவாக்கப்படுகிறது...",
  alreadyAccount: "ஏற்கனவே கணக்கு உள்ளதா?",
  signInLink: "உள்நுழையவும்",
  verifyCodeTitle: "கணக்கைச் சரிபார்க்கவும்",
  verifyCodeSubtitle: "அனுப்பப்பட்ட 6 இலக்க OTP குறியீட்டை உள்ளிடவும்:",
  emailLinkHint:
    "6 இலக்க குறியீட்டிற்கு பதிலாக சரிபார்ப்பு இணைப்பு மின்னஞ்சல் வந்ததா? கணக்கைச் செயல்படுத்த உங்கள் இன்பாக்ஸ் அல்லது ஸ்பேம் கோப்புறையில் உள்ள இணைப்பைக் கிளிக் செய்யவும்.",
  verifyBtn: "சரிபார்க்கவும்",
  verifying: "சரிபார்க்கப்படுகிறது...",
  didntReceiveOtp: "குறியீடு கிடைக்கவில்லையா?",
  resendCode: "மீண்டும் அனுப்புக",
  editContactLabel: "கைபேசி எண் அல்லது மின்னஞ்சலைத் திருத்துக",
  errInvalidPhone: "சரியான 10 இலக்க இந்திய கைபேசி எண்ணை உள்ளிடவும்.",
  errInvalidEmail: "சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.",
  errInvalidName: "உங்கள் முழுப் பெயரை உள்ளிடவும்.",
  errPasswordMin: "கடவுச்சொல் குறைந்தது 8 எழுத்துகள் இருக்க வேண்டும்.",
  errAgreeTerms: "விதிமுறைகள் & நிபந்தனைகள் மற்றும் தனியுரிமைக் கொள்கையை ஏற்கவும்.",
  errEnterEmailOtp: "மின்னஞ்சல் OTP பெற முதலில் மின்னஞ்சல் முகவரியை உள்ளிடவும்.",
  errEnterEmailReset: "கடவுச்சொல் மீட்பு இணைப்பைப் பெற மேலே மின்னஞ்சல் முகவரியை உள்ளிடவும்.",
  errNotConfigured: "இந்த சூழலில் அங்கீகார சேவை கட்டமைக்கப்படவில்லை.",
  errOtpLength: "சரிபார்ப்பு குறியீட்டின் 6 இலக்கங்களையும் உள்ளிடவும்.",
  errEmailAlreadyExists:
    "இந்த மின்னஞ்சலில் ஏற்கனவே சரிபார்க்கப்பட்ட கணக்கு உள்ளது. தயவுசெய்து உள்நுழையவும் அல்லது கடவுச்சொல் மறந்ததா என்பதைப் பயன்படுத்தவும்.",
  msgResetSent: "கடவுச்சொல் மீட்பு இணைப்பு உங்கள் மின்னஞ்சலுக்கு அனுப்பப்பட்டது.",
  msgOtpResent: "புதிய சரிபார்ப்பு குறியீடு / இணைப்பு மின்னஞ்சல் அனுப்பப்பட்டது.",
};

const KN_CATALOG: StorefrontTranslation["catalog"] = {
  filters: "ಫಿಲ್ಟರ್‌ಗಳು",
  sortLabel: "ಉತ್ಪನ್ನಗಳನ್ನು ವಿಂಗಡಿಸಿ",
  creationSingular: "ವಿನ್ಯಾಸ",
  creationPlural: "ವಿನ್ಯಾಸಗಳು",
  buyNow: "ಈಗಲೇ ಖರೀದಿಸಿ",
  opening: "ತೆರೆಯುತ್ತಿದೆ...",
  addToBag: "ಬ್ಯಾಗ್‌ಗೆ ಸೇರಿಸಿ",
  added: "ಸೇರಿಸಲಾಗಿದೆ ✓",
  outOfStock: "ಸ್ಟಾಕ್ ಇಲ್ಲ",
  off: "ರಿಯಾಯಿತಿ",
  newBadge: "ಹೊಸದು",
  limitedBadge: "ಸೀಮಿತ",
  bestsellerBadge: "ಅತಿ ಹೆಚ್ಚು ಮಾರಾಟ",
  sortFeatured: "ವಿಶೇಷ",
  sortNewest: "ಹೊಸ ಆಗಮನಗಳು",
  sortPriceAsc: "ಬೆಲೆ: ಕಡಿಮೆಯಿಂದ ಹೆಚ್ಚು",
  sortPriceDesc: "ಬೆಲೆ: ಹೆಚ್ಚಿನಿಂದ ಕಡಿಮೆ",
};

const KN_CART: StorefrontTranslation["cart"] = {
  title: "ನಿಮ್ಮ ಶಾಪಿಂಗ್ ಬ್ಯಾಗ್",
  subtitle:
    "ಸರ್ವರ್ ಪರಿಶೀಲಿಸಿದ ಬೆಲೆಗಳು ಮತ್ತು ಲಭ್ಯತೆ. ಚೆಕ್‌ಔಟ್ ಕೋಟ್ ದೃಢೀಕರಿಸುವವರೆಗೂ ಸ್ಟಾಕ್ ಕಾಯ್ದಿರಿಸಲಾಗುವುದಿಲ್ಲ.",
  accountBag: "ಖಾತೆ ಬ್ಯಾಗ್",
  previewBag: "ಪ್ರಿವ್ಯೂ ಬ್ಯಾಗ್",
  guestBag: "ಅತಿಥಿ ಬ್ಯಾಗ್",
  velvetRibbon: "ಉಚಿತ ಕರಕುಶಲ ರಾಯಲ್ ವೆಲ್ವೆಟ್ ಆಭರಣ ಪೆಟ್ಟಿಗೆ ಸೇರಿದೆ",
  stepBag: "1. ಬ್ಯಾಗ್",
  stepDelivery: "2. ಡೆಲಿವರಿ & ಕೋಟ್",
  stepPayment: "3. ಪಾವತಿ & ಆರ್ಡರ್",
  emptyTitle: "ನಿಮ್ಮ ಬ್ಯಾಗ್ ಖಾಲಿಯಾಗಿದೆ",
  emptyDesc:
    "ಬ್ರೈಡಲ್ ಚೋಕರ್‌ಗಳು, ಟೆಂಪಲ್ ಹಾರಗಳು, ಬಳೆಗಳು ಮತ್ತು ಹಬ್ಬದ ಕಿವಿಯೋಲೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.",
  browseCollections: "ಸಂಗ್ರಹಗಳನ್ನು ನೋಡಿ",
  unitPrice: "ಪ್ರತಿ ವಸ್ತುವಿನ ಬೆಲೆ",
  inStock: "ಸ್ಟಾಕ್ ಲಭ್ಯವಿದೆ",
  onlyLeft: "ಮಾತ್ರ ಉಳಿದಿವೆ",
  outOfStock: "ಸ್ಟಾಕ್ ಇಲ್ಲ / ಸಾಕಷ್ಟು ಲಭ್ಯವಿಲ್ಲ",
  remove: "ತೆಗೆದುಹಾಕಿ",
  orderEstimate: "ಆರ್ಡರ್ ಅಂದಾಜು",
  items: "ವಸ್ತು(ಗಳು)",
  promoLabel: "ರಾಯಲ್ ಆಫರ್ / ಪ್ರೋಮೋ ಕೋಡ್",
  promoPlaceholder: "ಉದಾ. FESTIVE10",
  promoApply: "ಅನ್ವಯಿಸಿ",
  promoChecking: "ಪರಿಶೀಲಿಸುತ್ತಿದೆ...",
  usePromo: "ಬಳಸಿ",
  subtotal: "ಉಪಮೊತ್ತ",
  shippingEstimate: "ಶಿಪ್ಪಿಂಗ್ ಅಂದಾಜು",
  freeShippingUnlocked: "ಉಚಿತ ಶಿಪ್ಪಿಂಗ್ ಅನ್‌ಲಾಕ್ ಆಗಿದೆ",
  taxes: "ತೆರಿಗೆಗಳು",
  taxesInclusive: "ಎಲ್ಲಾ ತೆರಿಗೆಗಳನ್ನು ಒಳಗೊಂಡಿದೆ",
  estimatedPayable: "ಅಂದಾಜು ಪಾವತಿ ಮೊತ್ತ",
  proceedToCheckout: "ಚೆಕ್‌ಔಟ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ",
  promoRequiredError: "ಅನ್ವಯಿಸಲು ಪ್ರೋಮೋ ಕೋಡ್ ನಮೂದಿಸಿ.",
  promoInvalidError: "ಪ್ರೋಮೋ ಕೋಡ್ ಅನ್ವಯಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
  qtyUpdateError: "ಬ್ಯಾಗ್ ಪ್ರಮಾಣವನ್ನು ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
  removeError: "ವಸ್ತುವನ್ನು ತೆಗೆದುಹಾಕಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
  networkError: "ಬ್ಯಾಗ್ ನವೀಕರಿಸುವಾಗ ನೆಟ್‌ವರ್ಕ್ ದೋಷ ಉಂಟಾಗಿದೆ.",
};

const KN_CHECKOUT: StorefrontTranslation["checkout"] = {
  title: "ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಚೆಕ್‌ಔಟ್",
  subtitleAuth:
    "ಸರ್ವರ್ ಪರಿಶೀಲಿಸಿದ ಕೋಟ್ ಪಡೆಯಲು ಉಳಿಸಿದ ವಿಳಾಸವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಹೊಸ ವಿಳಾಸ ನಮೂದಿಸಿ.",
  subtitleGuest: "ಸರ್ವರ್ ಪರಿಶೀಲಿಸಿದ INR ಬೆಲೆ • ವಿಮೆ ಮಾಡಿದ ಸುರಕ್ಷಿತ ಡೆಲಿವರಿ",
  stepBag: "ಬ್ಯಾಗ್",
  stepDelivery: "ಡೆಲಿವರಿ",
  stepPayment: "ಪಾವತಿ",
  velvetUnlocked: "ಉಚಿತ ರಾಯಲ್ ವೆಲ್ವೆಟ್ ಆಭರಣ ಪೆಟ್ಟಿಗೆ ಅನ್‌ಲಾಕ್ ಆಗಿದೆ!",
  applyCoupon: "ಕೂಪನ್ / ಆಫರ್ ಅನ್ವಯಿಸಿ",
  promoCodeOptional: "ಪ್ರೋಮೋ ಕೋಡ್ (ಐಚ್ಛಿಕ)",
  estimatedSubtotal: "ಅಂದಾಜು ಉಪಮೊತ್ತ",
  continueToDelivery: "ಡೆಲಿವರಿಗೆ ಮುಂದುವರಿಯಿರಿ →",
  deliveryAddress: "ಡೆಲಿವರಿ ವಿಳಾಸ",
  signInSaved: "ಉಳಿಸಿದ ವಿಳಾಸಗಳಿಗಾಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ",
  newDeliveryAddress: "ಹೊಸ ಡೆಲಿವರಿ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ",
  recipientName: "ಸ್ವೀಕರಿಸುವವರ ಪೂರ್ಣ ಹೆಸರು",
  mobileNumber: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ",
  addressLine1: "ಮನೆ / ಫ್ಲಾಟ್ / ಬೀದಿ ವಿಳಾಸ",
  addressLine2: "ಅಪಾರ್ಟ್‌ಮೆಂಟ್ / ಗುರುತು (ಐಚ್ಛಿಕ)",
  pinCode: "6 ಅಂಕಿಯ ಪಿನ್ ಕೋಡ್",
  city: "ನಗರ / ಪಟ್ಟಣ",
  state: "ರಾಜ್ಯ / ಕೇಂದ್ರಾಡಳಿತ ಪ್ರದೇಶ",
  editBag: "← ಬ್ಯಾಗ್ ತಿದ್ದುಪಡಿ",
  verifyingAddress: "ವಿಳಾಸ ಪರಿಶೀಲಿಸುತ್ತಿದೆ...",
  continueToPayment: "ಪಾವತಿಗೆ ಮುಂದುವರಿಯಿರಿ →",
  orderSavingsSummary: "ಆರ್ಡರ್ & ಉಳಿತಾಯ ಸಾರಾಂಶ",
  editAddress: "← ವಿಳಾಸ ತಿದ್ದುಪಡಿ",
  itemSubtotal: "ವಸ್ತುಗಳ ಉಪಮೊತ್ತ",
  discount: "ರಿಯಾಯಿತಿ",
  shipping: "ಶಿಪ್ಪಿಂಗ್",
  free: "ಉಚಿತ",
  codHandlingFee: "COD ನಿರ್ವಹಣಾ ಶುಲ್ಕ",
  taxes: "ತೆರಿಗೆಗಳು",
  taxesInclusive: "ಎಲ್ಲಾ ತೆರಿಗೆಗಳನ್ನು ಒಳಗೊಂಡಿದೆ",
  totalPayable: "ಪಾವತಿಸಬೇಕಾದ ಒಟ್ಟು ಮೊತ್ತ",
  reserveStock: "15 ನಿಮಿಷಗಳವರೆಗೆ ಸ್ಟಾಕ್ ಕಾಯ್ದಿರಿಸಿ",
  lockingStock: "ಸ್ಟಾಕ್ ಕಾಯ್ದಿರಿಸುತ್ತಿದೆ...",
  choosePaymentMethod: "ಪಾವತಿ ವಿಧಾನವನ್ನು ಆಯ್ಕೆಮಾಡಿ",
  prepaidOnline: "ಆನ್‌ಲೈನ್ ಪಾವತಿ (UPI / ಕಾರ್ಡ್ / ನೆಟ್‌ಬ್ಯಾಂಕಿಂಗ್)",
  cashOnDelivery: "ಕ್ಯಾಶ್ ಆನ್ ಡೆಲಿವರಿ (COD)",
  confirmingCod: "COD ಆರ್ಡರ್ ದೃಢೀಕರಿಸುತ್ತಿದೆ...",
  placeCodOrder: "COD ಆರ್ಡರ್ ಮಾಡಿ",
  preparingPayment: "ಪಾವತಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...",
  retryPayment: "ಪಾವತಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
  paySecurely: "ಸುರಕ್ಷಿತವಾಗಿ ಪಾವತಿಸಿ",
  unableCreateOrder: "ಪ್ರಸ್ತುತ ಆರ್ಡರ್ ರಚಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ.",
  trustSsl: "🔒 256-ಬಿಟ್ SSL ಎನ್‌ಕ್ರಿಪ್ಟ್ ಆಗಿದೆ",
  trustPlating: "✨ 1.5μ ಆಂಟಿ-ಟಾರ್ನಿಶ್ ಪ್ರಮಾಣೀಕೃತ",
  trustExchange: "🔄 7-ದಿನದ ಸುಲಭ ಬದಲಾವಣೆ",
};

const KN_AUTH: StorefrontTranslation["auth"] = {
  memberAccess: "ಸದಸ್ಯ ಪ್ರವೇಶ",
  signInHeading: "ತ್ರಿಶೂಸ್ ಆರ್ನಮೆಂಟ್ಸ್‌ಗೆ ಮತ್ತೆ ಸ್ವಾಗತ",
  signInBadge: "ಗ್ರಾಹಕ ಸೈನ್ ಇನ್",
  signInLead: "ನಿಮ್ಮ ಉಳಿಸಿದ ಪ್ರೊಫೈಲ್, ಡೆಲಿವರಿ ವಿಳಾಸಗಳು ಮತ್ತು ವಿಶ್‌ಲಿಸ್ಟ್ ಪ್ರವೇಶಿಸಿ.",
  signUpHeading: "ತ್ರಿಶೂಸ್ ಆರ್ನಮೆಂಟ್ಸ್‌ಗೆ ಸೇರಿ",
  signUpBadge: "ಖಾತೆ ರಚಿಸಿ",
  signUpLead: "ಡೆಲಿವರಿ ವಿಳಾಸಗಳನ್ನು ಉಳಿಸಿ ಮತ್ತು ಎಲ್ಲಾ ಸಾಧನಗಳಲ್ಲಿ ವಿಶ್‌ಲಿಸ್ಟ್ ಸಿಂಕ್ ಮಾಡಿ.",
  privilegeWishlistTitle: "ಉಳಿಸಿದ ವಿಶ್‌ಲಿಸ್ಟ್",
  privilegeWishlistDesc: "ಎಲ್ಲಾ ಸಾಧನಗಳಲ್ಲಿ ಬ್ರೈಡಲ್ ಸೆಟ್‌ಗಳನ್ನು ಉಳಿಸಿ.",
  privilegeTrackingTitle: "ನೇರ ಆರ್ಡರ್ ಟ್ರ್ಯಾಕಿಂಗ್",
  privilegeTrackingDesc: "ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ವೆಲ್ವೆಟ್ ಬಾಕ್ಸ್ ಡೆಲಿವರಿ ನವೀಕರಣಗಳನ್ನು ನೋಡಿ.",
  privilegeCheckoutTitle: "ವೇಗದ ಚೆಕ್‌ಔಟ್",
  privilegeCheckoutDesc: "ಪರಿಶೀಲಿಸಿದ ವಿಳಾಸಗಳನ್ನು ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಬಳಸಿ.",
  sessionExpiredAlert: "ನಿಮ್ಮ ಸೆಶನ್ ಅವಧಿ ಮುಗಿದಿದೆ. ಮುಂದುವರಿಯಲು ಮತ್ತೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.",
  callbackFailedAlert: "ಪರಿಶೀಲನೆ ಲಿಂಕ್ ಅವಧಿ ಮುಗಿದಿದೆ ಅಥವಾ ಅಮಾನ್ಯವಾಗಿದೆ. ಮತ್ತೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.",
  signInMethodLabel: "ಸೈನ್ ಇನ್ ವಿಧಾನ",
  phoneOtpTab: "ಫೋನ್ OTP (+91)",
  emailTab: "ಇಮೇಲ್",
  mobileLabel: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (+91)",
  sendPhoneOtp: "ಫೋನ್ OTP ಕಳುಹಿಸಿ",
  sendingOtp: "OTP ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...",
  emailLabel: "ಇಮೇಲ್ ವಿಳಾಸ",
  passwordLabel: "ಪಾಸ್‌ವರ್ಡ್",
  forgotPassword: "ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿರಾ?",
  sending: "ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...",
  showPassword: "ಪಾಸ್‌ವರ್ಡ್ ತೋರಿಸಿ",
  hidePassword: "ಪಾಸ್‌ವರ್ಡ್ ಮರೆಮಾಡಿ",
  signInBtn: "ಸೈನ್ ಇನ್",
  signingIn: "ಸೈನ್ ಇನ್ ಆಗುತ್ತಿದೆ...",
  signInEmailOtp: "ಇಮೇಲ್ OTP ಮೂಲಕ ಸೈನ್ ಇನ್ ಮಾಡಿ",
  orSignInEmail: "ಅಥವಾ ಇಮೇಲ್ ಮೂಲಕ ಸೈನ್ ಇನ್ ಮಾಡಿ",
  orUsePhoneOtp: "ಅಥವಾ ವೇಗದ ಫೋನ್ OTP ಬಳಸಿ",
  newCustomer: "ಹೊಸ ಗ್ರಾಹಕರೇ?",
  createAccountLink: "ಖಾತೆ ರಚಿಸಿ",
  fullNameLabel: "ಪೂರ್ಣ ಹೆಸರು",
  verificationMethod: "ಪರಿಶೀಲನಾ ವಿಧಾನ",
  verifyPhonePrimary: "ಫೋನ್ OTP ಮೂಲಕ ಪರಿಶೀಲಿಸಿ (ಪ್ರಮುಖ)",
  verifyEmailOption: "ಇಮೇಲ್ ಮೂಲಕ ಪರಿಶೀಲಿಸಿ (ಲಿಂಕ್ / OTP)",
  agreeWith: "ನಾನು",
  termsLink: "ನಿಯಮಗಳು ಮತ್ತು ಷರತ್ತುಗಳು",
  andText: "ಮತ್ತು",
  privacyLink: "ಗೌಪ್ಯತಾ ನೀತಿ",
  switchToEmail: "ಇಮೇಲ್ ಪರಿಶೀಲನೆಗೆ ಬದಲಾಯಿಸಿ",
  createAccountBtn: "ಖಾತೆ ರಚಿಸಿ",
  creatingAccount: "ಖಾತೆ ರಚಿಸಲಾಗುತ್ತಿದೆ...",
  alreadyAccount: "ಈಗಾಗಲೇ ಖಾತೆ ಇದೆಯೇ?",
  signInLink: "ಸೈನ್ ಇನ್",
  verifyCodeTitle: "ಖಾತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ",
  verifyCodeSubtitle: "ಕಳುಹಿಸಲಾದ 6 ಅಂಕಿಯ OTP ಕೋಡ್ ನಮೂದಿಸಿ:",
  emailLinkHint:
    "6 ಅಂಕಿಯ ಕೋಡ್ ಬದಲಿಗೆ ಪರಿಶೀಲನೆ ಲಿಂಕ್ ಇಮೇಲ್ ಬಂದಿದೆಯೇ? ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಲು ಇನ್‌ಬಾಕ್ಸ್ ಅಥವಾ ಸ್ಪ್ಯಾಮ್ ಫೋಲ್ಡರ್‌ನಲ್ಲಿರುವ ಲಿಂಕ್ ಕ್ಲಿಕ್ ಮಾಡಿ.",
  verifyBtn: "ಪರಿಶೀಲಿಸಿ",
  verifying: "ಪರಿಶೀಲಿಸುತ್ತಿದೆ...",
  didntReceiveOtp: "ಕೋಡ್ ಬಂದಿಲ್ಲವೇ?",
  resendCode: "ಮತ್ತೆ ಕಳುಹಿಸಿ",
  editContactLabel: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಅಥವಾ ಇಮೇಲ್ ತಿದ್ದುಪಡಿ",
  errInvalidPhone: "ಮಾನ್ಯವಾದ 10 ಅಂಕಿಯ ಭಾರತೀಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.",
  errInvalidEmail: "ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ ಇಮೇಲ್ ವಿಳಾಸ ನಮೂದಿಸಿ.",
  errInvalidName: "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ನಮೂದಿಸಿ.",
  errPasswordMin: "ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಿರಬೇಕು.",
  errAgreeTerms: "ನಿಯಮಗಳು & ಷರತ್ತುಗಳು ಮತ್ತು ಗೌಪ್ಯತಾ ನೀತಿಯನ್ನು ಒಪ್ಪಿಕೊಳ್ಳಿ.",
  errEnterEmailOtp: "ಇಮೇಲ್ OTP ಪಡೆಯಲು ಮೊದಲು ಇಮೇಲ್ ವಿಳಾಸ ನಮೂದಿಸಿ.",
  errEnterEmailReset: "ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ಪಡೆಯಲು ಮೇಲೆ ಇಮೇಲ್ ವಿಳಾಸ ನಮೂದಿಸಿ.",
  errNotConfigured: "ಈ ಪರಿಸರದಲ್ಲಿ ದೃಢೀಕರಣ ಸೇವೆ ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ.",
  errOtpLength: "ಪರಿಶೀಲನಾ ಕೋಡ್‌ನ ಎಲ್ಲಾ 6 ಅಂಕಿಗಳನ್ನು ನಮೂದಿಸಿ.",
  errEmailAlreadyExists:
    "ಈ ಇಮೇಲ್‌ನಲ್ಲಿ ಈಗಾಗಲೇ ಪರಿಶೀಲಿಸಿದ ಖಾತೆ ಇದೆ. ದಯವಿಟ್ಟು ಸೈನ್ ಇನ್ ಮಾಡಿ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿರಾ ಬಳಸಿ.",
  msgResetSent: "ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ನಿಮ್ಮ ಇಮೇಲ್‌ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.",
  msgOtpResent: "ಹೊಸ ಪರಿಶೀಲನಾ ಕೋಡ್ / ಲಿಂಕ್ ಇಮೇಲ್ ಕಳುಹಿಸಲಾಗಿದೆ.",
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
  velvetRibbon: "அனைத்து ஆர்டர்களுக்கும் பாதுகாப்பான பேக்கேஜிங் இணைக்கப்பட்டுள்ளது",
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
  freeShippingUnlocked: "செக் அவுட்டில் டெலிவரி கட்டணம் கணக்கிடப்படும்",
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
  velvetUnlocked: "பாதுகாப்பான பேக்கேஜிங் இணைக்கப்பட்டுள்ளது!",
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
      text: "PAN-INDIA SHIPROCKET DELIVERY • HANDCRAFTED THRISHU’S ORNAMENTS",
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
      shipping: "Pan-India Delivery",
      cod: "Cash On Delivery",
      returns: "Easy Returns",
      velvetBox: "Protective Packaging",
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
    auth: EN_AUTH,
  },
  ta: {
    announcement: {
      text: "இந்தியா முழுவதும் ஷிப்ராக்கெட் டெலிவரி • திரிஷுஸ் ஆர்னமெண்ட்ஸ் கைவினை ஆபரணங்கள்",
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
      shipping: "இந்தியா முழுவதும் டெலிவரி",
      cod: "பணம் செலுத்திப் பெறுக",
      returns: "எளிய திருப்பி அனுப்புதல்",
      velvetBox: "பாதுகாப்பான பேக்கேஜிங்",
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
    auth: TA_AUTH,
  },
  hi: {
    announcement: {
      text: "पूरे भारत में शिपरॉकेट डिलीवरी • त्रिशुज़ ऑर्नामेंट्स हस्तनिर्मित आभूषण",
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
      shipping: "अखिल भारतीय डिलीवरी",
      cod: "कैश ऑन डिलीवरी",
      returns: "सरल वापसी",
      velvetBox: "सुरक्षित पैकेजिंग",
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
    auth: EN_AUTH,
  },
  te: {
    announcement: {
      text: "భారతదేశం అంతటా షిప్‌రాకెట్ డెలివరీ • త్రిషుస్ ఆర్నమెంట్స్ హస్తకళా ఆభరణాలు",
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
      shipping: "భారతదేశం అంతటా డెలివరీ",
      cod: "క్యాష్ ఆన్ డెలివరీ",
      returns: "సులభ రిటర్న్స్",
      velvetBox: "సురక్షిత ప్యాకేజింగ్",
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
    auth: EN_AUTH,
  },
  ml: {
    announcement: {
      text: "ഇന്ത്യയിലുടനീളം ഷിപ്പ്‌റോക്കറ്റ് ഡെലിവറി • ത്രിഷൂസ് ഓർണമെന്റ്സ് കരകൗശല ആഭരണങ്ങൾ",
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
      shipping: "ഇന്ത്യയിലുടനീളം ഡെലിവറി",
      cod: "ക്യാഷ് ഓൺ ഡെലിവറി",
      returns: "എളുപ്പമുള്ള റിട്ടേൺ",
      velvetBox: "സുരക്ഷിത പാക്കേജിംഗ്",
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
    auth: EN_AUTH,
  },
  kn: {
    announcement: {
      text: "ಭಾರತದಾದ್ಯಂತ ಶಿಪ್‌ರಾಕೆಟ್ ಡೆಲಿವರಿ • ತ್ರಿಶೂಸ್ ಆರ್ನಮೆಂಟ್ಸ್ ಕರಕುಶಲ ಆಭರಣಗಳು",
      changeLanguageLabel: "ಭಾಷೆ ಬದಲಾಯಿಸಿ",
    },
    modal: {
      title: "ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ",
      subtitle: "ಆದ್ಯತೆಯ ಪ್ರದರ್ಶನ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ",
      apply: "ಅನ್ವಯಿಸಿ",
      closeLabel: "ಭಾಷೆ ಆಯ್ಕೆಯನ್ನು ಮುಚ್ಚಿ",
    },
    nav: {
      newArrivals: "ಹೊಸ ಆಗಮನಗಳು",
      bridalSets: "ಬ್ರೈಡಲ್ ಸೆಟ್‌ಗಳು",
      necklaces: "ನೆಕ್ಲೇಸ್‌ಗಳು",
      earrings: "ಕಿವಿಯೋಲೆಗಳು",
      bangles: "ಬಳೆಗಳು",
      home: "ಮುಖಪುಟ",
      shop: "ಶಾಪ್",
      search: "ಹುಡುಕಿ",
      wishlist: "ವಿಶ್‌ಲಿಸ್ಟ್",
      account: "ಖಾತೆ",
    },
    hero: {
      pill: "ಹಬ್ಬದ ಸಂಗ್ರಹ",
      title: "ಪ್ರತಿ ಕ್ಷಣವನ್ನು ನಿಮ್ಮದಾಗಿಸುವ ಆಭರಣಗಳು",
      subtitle:
        "ಆಧುನಿಕ ಆಚರಣೆಗಳಿಗಾಗಿ ಜೈಪುರದ ಕಲಾವಿದರು ಕೈಯಿಂದ ತಯಾರಿಸಿದ ಕುಂದನ್ ಚೋಕರ್‌ಗಳು ಮತ್ತು ಟೆಂಪಲ್ ಹಾರಗಳು.",
      primaryCta: "ಹಬ್ಬದ ಸಂಗ್ರಹ ನೋಡಿ",
      secondaryCta: "ಬ್ರೈಡಲ್ ಸಂಗ್ರಹ",
    },
    trust: {
      shipping: "ಭಾರತದಾದ್ಯಂತ ಡೆಲಿವರಿ",
      cod: "ಕ್ಯಾಶ್ ಆನ್ ಡೆಲಿವರಿ",
      returns: "ಸುಲಭ ರಿಟರ್ನ್",
      velvetBox: "ಸುರಕ್ಷಿತ ಪ್ಯಾಕೇಜಿಂಗ್",
    },
    footer: {
      vaultEyebrow: "ರಾಯಲ್ ವಾಲ್ಟ್",
      vaultTitle: "ರಾಯಲ್ ವಾಲ್ಟ್‌ಗೆ ಸೇರಿ",
      vaultDesc:
        "ವಿಶೇಷ ಬ್ರೈಡಲ್ ಸಂಗ್ರಹಗಳು, ಮುಂಚಿತ ಪ್ರವೇಶ ಮತ್ತು ಋತುಮಾನದ ವಿನ್ಯಾಸಗಳು.",
      vaultPlaceholder: "ನಿಮ್ಮ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ",
      vaultCta: "ವಿಶೇಷ ಸೌಲಭ್ಯ ಪಡೆಯಿರಿ",
      brandCopy:
        "ಭಾರತದಾದ್ಯಂತ ವಿವಾಹ ಸಮಾರಂಭಗಳು ಮತ್ತು ಹಬ್ಬಗಳಿಗಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಲಾದ ರಾಜ ಆಭರಣಗಳು.",
      bridalInquiry: "ಬ್ರೈಡಲ್ ಸ್ಟೈಲಿಂಗ್ ವಿಚಾರಣೆ",
      collections: "ಸಂಗ್ರಹಗಳು",
      careAndPolicies: "ಆರೈಕೆ ಮತ್ತು ನೀತಿಗಳು",
      languageLabel: "ಭಾಷೆ:",
    },
    catalog: KN_CATALOG,
    cart: KN_CART,
    checkout: KN_CHECKOUT,
    auth: KN_AUTH,
  },
};

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return (
    value === "en" ||
    value === "ta" ||
    value === "hi" ||
    value === "te" ||
    value === "ml" ||
    value === "kn"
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
