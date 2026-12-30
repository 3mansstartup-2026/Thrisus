import {
  BUSINESS_INFO,
  STATUTORY_GRIEVANCE_POINTS,
} from "../legal/business-info.ts";

export type StorefrontPolicySlug =
  | "returns"
  | "replacement-exchange"
  | "shipping"
  | "privacy"
  | "terms"
  | "care";

export interface StorefrontPolicyTable {
  headers: readonly string[];
  rows: readonly (readonly string[])[];
}

export interface StorefrontPolicySection {
  id: string;
  heading: string;
  points: readonly string[];
  table?: StorefrontPolicyTable;
}

export interface StorefrontPolicyDoc {
  slug: StorefrontPolicySlug;
  title: string;
  shortLabel: string;
  summary: string;
  badgeLabel: string;
  effectiveDate: string;
  lastUpdated: string;
  indexable: boolean;
  sections: readonly StorefrontPolicySection[];
}

export const STOREFRONT_POLICY_SLUGS: readonly StorefrontPolicySlug[] = [
  "shipping",
  "returns",
  "replacement-exchange",
  "privacy",
  "terms",
  "care",
] as const;

const POLICY_BY_SLUG: Record<StorefrontPolicySlug, StorefrontPolicyDoc> = {
  returns: {
    slug: "returns",
    title: "Return, Refund & Cancellation Policy",
    shortLabel: "Returns & Refunds",
    summary: `Finalized return, cancellation, inspection, and refund terms for ${BUSINESS_INFO.brandName} (${BUSINESS_INFO.legalEntity}).`,
    badgeLabel: `Effective ${BUSINESS_INFO.effectiveDate}`,
    effectiveDate: BUSINESS_INFO.effectiveDate,
    lastUpdated: BUSINESS_INFO.lastUpdated,
    indexable: true,
    sections: [
      {
        id: "eligibility-window",
        heading: "1. 7-Day Return Eligibility Window",
        points: [
          `You may request a return within ${BUSINESS_INFO.returns.windowDays} days from the date of order delivery.`,
          "Returned items must be unused, unworn, and in their original packaging with all tags, pouches, and hygiene seals intact.",
          "Orders are accepted and processed 7 days a week including Sundays (courier pickup follows Shiprocket working days). Return, refund, and customer care support operates Monday–Saturday, 10:00 AM – 6:00 PM IST (Closed on Sundays).",
        ],
      },
      {
        id: "unboxing-video-verification",
        heading: "2. Compulsory Unboxing Video & Photo Fallback",
        points: [
          "A continuous, unedited 360-degree unboxing video starting from the sealed parcel (clearly showing the shipping label / Air Waybill (AWB) and outer tamper-evident packaging) through opening and inspecting the contents is compulsory for damaged, defective, wrong, or missing-item claims.",
          "Where a video file cannot be uploaded or needs supplementary clarity, clear high-resolution photographs of the outer parcel, AWB label, and product may be submitted as a fallback for identification and verification alongside the claim review.",
        ],
      },
      {
        id: "reverse-pickup-fees",
        heading: "3. Reverse Pickup Fees",
        points: [
          `Damaged, defective, wrong, or missing items: Free (₹${BUSINESS_INFO.returns.defectivePickupFeeInr}) reverse pickup arranged by ${BUSINESS_INFO.brandName}.`,
          `Eligible change-of-mind returns: A flat ₹${BUSINESS_INFO.returns.changeOfMindPickupFeeInr} reverse pickup fee applies and is deducted from the refund or collected prior to pickup scheduling.`,
        ],
      },
      {
        id: "cancellations",
        heading: "4. Order Cancellations (Pre-Dispatch & Post-AWB)",
        points: [
          "Free cancellation before handover/AWB dispatch: You may cancel your order at zero cost before the parcel is handed over to the courier or assigned an AWB for dispatch.",
          "Post-AWB cancellation: Once an AWB is generated and the shipment is in transit, cancellation stops the parcel mid-transit (RTO). Any applicable shipping or return-to-origin charges will be adjusted once the parcel returns to our facility.",
        ],
      },
      {
        id: "inspection-and-refunds",
        heading: "5. Inspection & Refund Timelines",
        points: [
          `Returned parcels undergo quality inspection within ${BUSINESS_INFO.returns.inspectionWindow} of receipt at our Hosur facility.`,
          `Prepaid orders: Refunds are initiated via Razorpay to the original payment method within ${BUSINESS_INFO.returns.razorpayProcessingDays} of inspection approval, followed by ${BUSINESS_INFO.returns.bankCreditDays} for bank/card settlement.`,
          "Cash on Delivery (COD) orders: Approved COD refunds are transferred via UPI, NEFT, or IMPS to the bank account or UPI ID confirmed by the customer.",
          `Security notice: ${BUSINESS_INFO.brandName} will NEVER ask you to share your OTP, UPI PIN, card CVV, or banking passwords to process a refund or cancellation.`,
        ],
      },
      {
        id: "grievance-redressal",
        heading: "6. Statutory Grievance Redressal",
        points: STATUTORY_GRIEVANCE_POINTS,
      },
    ],
  },

  "replacement-exchange": {
    slug: "replacement-exchange",
    title: "Replacement & Exchange Policy",
    shortLabel: "Replacement & Exchange",
    summary: `Finalized replacement and exchange rules for ${BUSINESS_INFO.brandName} (${BUSINESS_INFO.legalEntity}).`,
    badgeLabel: `Effective ${BUSINESS_INFO.effectiveDate}`,
    effectiveDate: BUSINESS_INFO.effectiveDate,
    lastUpdated: BUSINESS_INFO.lastUpdated,
    indexable: true,
    sections: [
      {
        id: "exchange-window-and-limit",
        heading: "1. 7-Day Window & Exchange Limit",
        points: [
          `Replacement or exchange requests must be raised within ${BUSINESS_INFO.returns.windowDays} days from the date of delivery.`,
          `A limit of ${BUSINESS_INFO.returns.maxChangeOfMindExchangesPerOrder} change-of-mind exchange applies per order.`,
          "Exchange requests are reviewed Monday–Saturday, 10:00 AM – 6:00 PM IST (Closed on Sundays). Courier pickups follow Shiprocket working days.",
        ],
      },
      {
        id: "evidence-and-pickup-fees",
        heading: "2. Video-First Verification & Pickup Fees",
        points: [
          "The same continuous unboxing video rule (showing the sealed parcel, AWB label, and contents) with clear photo fallback for identification/verification applies to all damaged, defective, wrong, or missing-item replacement claims.",
          `Damaged, defective, wrong, or missing items: Free (₹${BUSINESS_INFO.returns.defectivePickupFeeInr}) reverse pickup and replacement dispatch.`,
          `Eligible change-of-mind exchanges (size/style swap): A flat ₹${BUSINESS_INFO.returns.changeOfMindPickupFeeInr} reverse pickup fee applies.`,
        ],
      },
      {
        id: "hygiene-and-exclusions",
        heading: "3. Hygiene Rules & Non-Exchangeable Items",
        points: [
          "Pierced jewellery items (such as earrings, jhumkas, and ear cuffs) are excluded from return or exchange if the hygiene seal has been opened, unless the item arrived damaged, defective, or wrong.",
          "Customised/made-to-order pieces and final-sale clearance items are excluded from change-of-mind exchanges.",
        ],
      },
      {
        id: "serviceability-and-stock",
        heading: "4. Non-Serviceable PIN Codes & Out-of-Stock Replacements",
        points: [
          "If your delivery PIN code is non-serviceable for reverse pickup by our courier partners, you may self-ship the unused item in protective packaging to our Hosur address via a trackable courier; verified self-ship postage is reimbursed for approved defective/wrong-item claims.",
          "If the requested replacement variant is out of stock at the time of inspection approval, you may choose an alternate piece of equal value or opt for a full refund to your original payment method / UPI / bank account.",
        ],
      },
      {
        id: "grievance-redressal",
        heading: "5. Statutory Grievance Redressal",
        points: STATUTORY_GRIEVANCE_POINTS,
      },
    ],
  },

  shipping: {
    slug: "shipping",
    title: "Shipping & Delivery Policy",
    shortLabel: "Shipping & Delivery",
    summary: `Pan-India shipping rates, dispatch timelines, COD rules, and delivery handling for ${BUSINESS_INFO.brandName}.`,
    badgeLabel: `Effective ${BUSINESS_INFO.effectiveDate}`,
    effectiveDate: BUSINESS_INFO.effectiveDate,
    lastUpdated: BUSINESS_INFO.lastUpdated,
    indexable: true,
    sections: [
      {
        id: "service-area-and-charges",
        heading: "1. Pan-India Coverage & Shipping Charges",
        points: [
          `We ship across ${BUSINESS_INFO.shipping.countryScope} through Shiprocket-integrated courier partners.`,
          "We do not offer blanket free shipping across the storefront.",
          `Standard shipping is ₹${BUSINESS_INFO.shipping.baseFeeInr} base per delivery on a Shiprocket basis (select items may factor standard shipping into their listed price).`,
          "Any excess courier charge for orders exceeding standard weight or remote-zone limits is displayed clearly at checkout before payment.",
        ],
      },
      {
        id: "cod-rules",
        heading: "2. Cash on Delivery (COD) Availability & Verification",
        points: [
          "Cash on Delivery (COD) is available on eligible PIN codes; any applicable COD fee and order limit are displayed clearly at checkout before confirmation.",
          `COD orders above ₹${BUSINESS_INFO.shipping.codConfirmationThresholdInr.toLocaleString("en-IN")} require a quick phone or WhatsApp confirmation from ${BUSINESS_INFO.support.phoneDisplay} before dispatch.`,
        ],
      },
      {
        id: "dispatch-and-schedule",
        heading: "3. Dispatch Timelines & Operating Schedule",
        points: [
          `Standard orders are dispatched within ${BUSINESS_INFO.shipping.standardDispatchWindow}; bridal sets and bulk orders are dispatched within ${BUSINESS_INFO.shipping.bridalBulkDispatchWindow}.`,
          BUSINESS_INFO.support.orderAcceptanceSchedule,
          "Once dispatched, your courier partner name, Air Waybill (AWB) number, and live tracking timeline are available on your order detail page.",
        ],
      },
      {
        id: "ndr-rto-and-tampered-parcels",
        heading: "4. Undelivered Parcels (NDR/RTO) & Tampered Packages",
        points: [
          "Non-Delivery Reports (NDR) & Return to Origin (RTO): If a delivery fails due to an incorrect address, unreachable phone number, or repeated customer unavailability, our team or courier will attempt re-delivery. Unclaimed parcels returned to origin (RTO) may incur return shipping deductions before any eligible refund.",
          "Tampered or damaged outer parcel: If the outer parcel appears torn, crushed, or tampered with at the time of delivery, please refuse delivery or record a clear continuous unboxing video at handoff and contact support immediately.",
        ],
      },
      {
        id: "grievance-redressal",
        heading: "5. Statutory Grievance Redressal",
        points: STATUTORY_GRIEVANCE_POINTS,
      },
    ],
  },

  privacy: {
    slug: "privacy",
    title: "Privacy Policy",
    shortLabel: "Privacy Policy",
    summary: `How ${BUSINESS_INFO.brandName} (${BUSINESS_INFO.legalEntity}) collects, uses, stores, and protects your personal data under Indian law.`,
    badgeLabel: `Effective ${BUSINESS_INFO.effectiveDate}`,
    effectiveDate: BUSINESS_INFO.effectiveDate,
    lastUpdated: BUSINESS_INFO.lastUpdated,
    indexable: true,
    sections: [
      {
        id: "legal-framework",
        heading: "1. Statutory Framework & Data Fiduciary",
        points: [
          `This Privacy Policy is published by ${BUSINESS_INFO.legalEntity}, operating ${BUSINESS_INFO.websiteUrl}, in compliance with the Information Technology Act, 2000, the SPDI Rules, 2011, and the Digital Personal Data Protection (DPDP) Act, 2023 & DPDP Rules, 2025 (whose core obligations take effect on 13 May 2027).`,
          `Registered Office: ${BUSINESS_INFO.registeredAddress}.`,
        ],
      },
      {
        id: "data-collection-table",
        heading: "2. Itemized Data We Collect & Purpose",
        points: [
          "We collect only the personal data necessary to provide storefront accounts, fulfill orders, verify payments, and resolve support requests:",
        ],
        table: {
          headers: ["Category", "Data Elements", "Purpose & Legal Basis"],
          rows: [
            [
              "Account & Identity",
              "Name, email address, phone number, authentication tokens",
              "Account sign-in, order communication, and customer verification",
            ],
            [
              "Shipping & Delivery",
              "Recipient name, street address, city, state, PIN code, delivery phone",
              "Serviceability checks, Shiprocket dispatch, and delivery updates",
            ],
            [
              "Payments & Refunds",
              "Razorpay order/payment IDs, payment status, UPI/bank details for COD refunds",
              "Order confirmation, fraud prevention, and refund settlement (we do not store full card numbers or CVVs)",
            ],
            [
              "Support & Evidence",
              "Unboxing videos, parcel photos, grievance messages, ticket logs",
              "Return/exchange verification and statutory grievance redressal",
            ],
          ],
        },
      },
      {
        id: "virtual-try-on",
        heading: "3. Local Browser-Only Virtual Try-On Camera Processing",
        points: [
          "When you use our Virtual Try-On feature, camera access is processed strictly locally inside your browser.",
          "Video frames from your camera are NOT uploaded to, stored on, or transmitted to our servers or third-party servers.",
        ],
      },
      {
        id: "processors-and-cookies",
        heading: "4. Authorised Data Processors & Essential Cookies",
        points: [
          "Data Processors: We share only task-specific data with vetted infrastructure and service providers — Supabase (database & authentication), Cloudflare (edge hosting & security), Razorpay (payment processing), Shiprocket (logistics & tracking), Resend via auth.thrishusornament.com (transactional email), Cloudinary (product media delivery), and our authorised SMS/WhatsApp provider (including Meta WhatsApp Cloud API once activated).",
          "Essential Cookies: We use strictly necessary session and security cookies, including Supabase auth cookies (sb-*-auth-token) and admin idle-timeout tracking (thrisus_admin_last_active). We do not sell your personal data.",
        ],
      },
      {
        id: "retention-breach-and-rights",
        heading: "5. Retention, Breach Notice, Data Principal Rights & Children",
        points: [
          "Retention & Erasure: Order, tax/accounting, and grievance records are retained as required by applicable Indian law; account and address records may be erased upon request once active orders and statutory obligations are settled.",
          "Data Breach Notification: In the event of a personal data breach, we will notify affected users and report to the Data Protection Board of India within 72 hours once Rule 7 of the DPDP Rules takes effect.",
          "Your Rights (DPDP Rule 14): You may request access, correction, updating, or erasure of your personal data, or withdraw consent, by contacting our Grievance Officer. Valid Data Principal requests are addressed within the statutory 90-day DPDP Rule 14 window.",
          "Children's Privacy: This storefront is intended for users aged 18 years and above. We do not knowingly collect personal data from minors without verifiable parental/guardian consent.",
        ],
      },
      {
        id: "grievance-redressal",
        heading: "6. Statutory Grievance Redressal",
        points: STATUTORY_GRIEVANCE_POINTS,
      },
    ],
  },

  terms: {
    slug: "terms",
    title: "Terms & Conditions",
    shortLabel: "Terms & Conditions",
    summary: `Terms of use and sale governing purchases from ${BUSINESS_INFO.brandName} (${BUSINESS_INFO.legalEntity}).`,
    badgeLabel: `Effective ${BUSINESS_INFO.effectiveDate}`,
    effectiveDate: BUSINESS_INFO.effectiveDate,
    lastUpdated: BUSINESS_INFO.lastUpdated,
    indexable: true,
    sections: [
      {
        id: "eligibility-and-product-disclosures",
        heading: "1. Eligibility & Imitation / Demi-Fine Jewellery Disclosures",
        points: [
          "You must be at least 18 years old and legally competent to contract under the Indian Contract Act, 1872 to place an order.",
          `${BUSINESS_INFO.brandName} sells handcrafted imitation and demi-fine fashion jewellery. Our products are NOT made of solid gold, pure silver, natural diamonds, or certified precious gemstones unless explicitly stated otherwise on a specific product page.`,
          "Minor handcraft variations, lighting differences in photography, and natural finish patina over time are inherent to handcrafted imitation jewellery. Country of origin and care notes are disclosed on product listings.",
        ],
      },
      {
        id: "pricing-and-shipping",
        heading: "2. Pricing, Promotional Reductions & Shipping Summary",
        points: [
          "All prices are listed in Indian Rupees (INR) and are inclusive of applicable taxes.",
          "Promotional Price Transparency: In line with Consumer Protection (E-Commerce) Rules, Rule 4(13) (effective 1 January 2027), any promotional percentage or price-drop comparison reflects the lowest price charged for that item during the preceding 30 days.",
          `Shipping Summary: Standard delivery is ₹${BUSINESS_INFO.shipping.baseFeeInr} base per delivery on a Shiprocket basis (with no blanket free shipping). Any excess weight/zone fee or COD eligibility/limit is displayed at checkout before confirmation.`,
        ],
      },
      {
        id: "payments-and-verification",
        heading: "3. Payments (Razorpay & COD) & Order Acceptance",
        points: [
          "We accept prepaid payments via Razorpay (UPI, RuPay, Visa, Mastercard, net banking) and Cash on Delivery (COD) on eligible PIN codes.",
          "Prepaid orders are confirmed only upon server-side signature verification from Razorpay. We reserve the right to cancel orders in case of pricing errors, suspected fraud, or unverified high-value COD requests.",
        ],
      },
      {
        id: "ip-conduct-liability",
        heading: "4. Intellectual Property, Conduct, Liability & Force Majeure",
        points: [
          `All brand names, logos, product photography, descriptions, and site designs belong to ${BUSINESS_INFO.legalEntity} and may not be reproduced without written permission.`,
          "Customers agree not to post fraudulent reviews, abuse promotional codes, or interfere with storefront security.",
          "Limitation of Liability: To the maximum extent permitted by law, our aggregate liability for any order-related claim is capped at the total order price paid by you for that order.",
          "Force Majeure: We are not liable for delays caused by events beyond reasonable control, including natural disasters, strikes, courier disruptions, or government restrictions.",
        ],
      },
      {
        id: "governing-law",
        heading: "5. Governing Law & Jurisdiction",
        points: [
          `These Terms are governed by the laws of India. Subject to your statutory rights to approach appropriate consumer commissions under the Consumer Protection Act, 2019, courts at ${BUSINESS_INFO.jurisdictionCity} shall have jurisdiction.`,
        ],
      },
      {
        id: "grievance-redressal",
        heading: "6. Statutory Grievance Redressal",
        points: STATUTORY_GRIEVANCE_POINTS,
      },
    ],
  },

  care: {
    slug: "care",
    title: "Jewelry Care Guide",
    shortLabel: "Jewelry Care",
    summary: `Handling, storage, and finish preservation guidance for ${BUSINESS_INFO.brandName} imitation and demi-fine jewellery.`,
    badgeLabel: `Updated ${BUSINESS_INFO.lastUpdated}`,
    effectiveDate: BUSINESS_INFO.effectiveDate,
    lastUpdated: BUSINESS_INFO.lastUpdated,
    indexable: false,
    sections: [
      {
        id: "daily-handling",
        heading: "Daily Handling & Storage",
        points: [
          "Put jewellery on after applying perfumes, cosmetics, hairspray, or lotions so sprays and moisture do not settle on the finish.",
          "Keep imitation pieces dry and remove them before bathing, swimming, or heavy perspiration.",
          "Wipe gently with a clean, soft, dry cloth after wearing and store each piece separately in a dry pouch or lined box.",
        ],
      },
      {
        id: "material-transparency",
        heading: "Material & Plating Transparency",
        points: [
          "Each published product displays its reviewed base material, plating disclosure, and specific care notes directly on its product detail page.",
          `For product-specific care questions, reach our team Monday–Saturday, 10:00 AM – 6:00 PM IST at ${BUSINESS_INFO.support.email} or ${BUSINESS_INFO.support.phoneDisplay}.`,
        ],
      },
    ],
  },
};

export function getStorefrontPolicy(slug: string): StorefrontPolicyDoc | null {
  if (!Object.hasOwn(POLICY_BY_SLUG, slug)) {
    return null;
  }
  return POLICY_BY_SLUG[slug as StorefrontPolicySlug];
}

export function listStorefrontPolicies(): readonly StorefrontPolicyDoc[] {
  return STOREFRONT_POLICY_SLUGS.map((slug) => POLICY_BY_SLUG[slug]);
}
