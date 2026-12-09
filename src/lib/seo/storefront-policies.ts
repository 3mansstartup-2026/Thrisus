export type StorefrontPolicySlug =
  | "shipping"
  | "returns"
  | "care"
  | "privacy"
  | "terms";

export interface StorefrontPolicySection {
  heading: string;
  points: readonly string[];
}

export interface StorefrontPolicyDoc {
  slug: StorefrontPolicySlug;
  title: string;
  shortLabel: string;
  summary: string;
  approvalStatus: string;
  sections: readonly StorefrontPolicySection[];
}

export const STOREFRONT_POLICY_SLUGS: readonly StorefrontPolicySlug[] = [
  "shipping",
  "returns",
  "care",
  "privacy",
  "terms",
] as const;

const POLICY_BY_SLUG: Record<StorefrontPolicySlug, StorefrontPolicyDoc> = {
  shipping: {
    slug: "shipping",
    title: "Shipping Policy",
    shortLabel: "Shipping",
    summary:
      "Pre-launch storefront disclosure covering checkout PIN serviceability checks, Cash on Delivery verification, and shipment tracking via Shiprocket.",
    approvalStatus: "Draft Storefront Notice — Pending Client Sign-Off",
    sections: [
      {
        heading: "Checkout Serviceability & Fee Calculation",
        points: [
          "Shipping eligibility, standard delivery charges, and Cash on Delivery (COD) availability are calculated server-side in INR when you enter your delivery PIN at checkout.",
          "Totals shown in your quote summary expire automatically after the server quote window and are re-verified before order creation.",
        ],
      },
      {
        heading: "Dispatch & Tracking Updates",
        points: [
          "Once an order is packed and handed over to a courier partner via Shiprocket, the courier name, Air Waybill (AWB), and scan timeline appear on your order detail page.",
          "Final dispatch cut-off times, free-shipping order threshold, serviceable PIN exclusions, and estimated transit SLAs are awaiting final client confirmation prior to public launch.",
        ],
      },
    ],
  },
  returns: {
    slug: "returns",
    title: "Returns & Exchanges Policy",
    shortLabel: "Returns",
    summary:
      "Pre-launch storefront placeholder for THRISUS Royal Adornments return, exchange, and damaged-parcel reporting criteria.",
    approvalStatus: "Draft Storefront Notice — Pending Client Sign-Off",
    sections: [
      {
        heading: "Client Legal Acceptance Pending",
        points: [
          "The official return/exchange eligibility window, unused tag-intact jewelry hygiene criteria, unboxing evidence requirements, reverse-pickup rules, and refund timelines are awaiting final legal sign-off by the brand owner.",
          "Do not treat this staging preview notice as a binding commercial return policy until the approved production text is published.",
        ],
      },
      {
        heading: "Order Status & Assistance",
        points: [
          "Signed-in customers can review order and shipment states under Account Orders, and guests can view their confirmation status using their order link.",
        ],
      },
    ],
  },
  care: {
    slug: "care",
    title: "Jewelry Care Guide",
    shortLabel: "Jewelry Care",
    summary:
      "General handling practices for royal imitation jewelry. Always review product-specific material, plating, and care disclosures on each product page.",
    approvalStatus: "Draft Storefront Notice — Pending Client Sign-Off",
    sections: [
      {
        heading: "Daily Handling & Storage",
        points: [
          "Put jewelry on after applying perfumes, cosmetics, hairspray, or lotions so sprays and moisture do not settle on the finish.",
          "Keep imitation pieces dry and remove them before bathing, swimming, or heavy perspiration.",
          "Wipe gently with a clean, soft, dry cloth after wearing and store each piece separately in a dry pouch or lined box.",
        ],
      },
      {
        heading: "Material & Plating Transparency",
        points: [
          "Each published product displays its reviewed base material, plating disclosure, and specific care notes directly on its product detail page.",
          "Final brand care instructions and any client-approved finish warranty notes are subject to pre-launch client sign-off.",
        ],
      },
    ],
  },
  privacy: {
    slug: "privacy",
    title: "Privacy Policy",
    shortLabel: "Privacy",
    summary:
      "Pre-launch data-handling summary for THRISUS Royal Adornments account, address book, checkout, payment verification, and fulfillment tracking.",
    approvalStatus: "Draft Storefront Notice — Pending Client Sign-Off",
    sections: [
      {
        heading: "Data Collected for Storefront Operations",
        points: [
          "Account authentication, saved shipping addresses, wishlist entries, and cart state are stored using Supabase with row-level customer isolation.",
          "Order totals, payment signatures, and shipment tracking events are processed through Razorpay and Shiprocket solely to fulfill and verify orders.",
        ],
      },
      {
        heading: "Pending Client Legal Disclosures",
        points: [
          "Registered legal entity name, registered business address, grievance officer contact details, retention timelines, and cookie preferences are awaiting client legal sign-off before production launch.",
        ],
      },
    ],
  },
  terms: {
    slug: "terms",
    title: "Terms of Use",
    shortLabel: "Terms",
    summary:
      "Pre-launch terms summary covering INR catalog pricing, server-verified checkout totals, and pending commercial disclosures.",
    approvalStatus: "Draft Storefront Notice — Pending Client Sign-Off",
    sections: [
      {
        heading: "Pricing, Stock & Order Confirmation",
        points: [
          "All storefront prices are presented in Indian Rupees (INR). Cart quotes, promotion eligibility, stock reservations, and Razorpay or COD order confirmations are validated server-side.",
          "No prepaid order is marked confirmed solely from a browser redirect; payment capture is verified against signed server callbacks.",
        ],
      },
      {
        heading: "Pending Legal Entity & Tax Disclosures",
        points: [
          "Final legal entity identification, GST invoicing disclosures, governing law jurisdiction, and dispute resolution terms are pending client legal approval prior to production release.",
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
