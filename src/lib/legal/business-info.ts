/**
 * Single source of truth for THRISHU’S ORNAMENTS legal, business, support,
 * and statutory grievance redressal details.
 *
 * Kept free of `@/` path aliases so Node 22 native `.test.mjs` suites can
 * import it directly if needed.
 */

export const BUSINESS_INFO = {
  brandName: "THRISHU’S ORNAMENTS",
  legalEntity: "Thrishu’s Ornaments (Proprietor: Praveena)",
  proprietorName: "Praveena",
  websiteUrl: "https://thrishusornament.com",
  websiteHost: "thrishusornament.com",
  gstin: null as string | null,
  effectiveDate: "1 January 2027",
  lastUpdated: "30 December 2026",
  registeredAddress:
    "Papanna Thottan, Brindhavan Nagar, Bagalur Road, Hosur, Krishnagiri District, Tamil Nadu — 635109, India",
  jurisdictionCity: "Hosur, Tamil Nadu",
  support: {
    grievanceOfficerName: "Praveena",
    grievanceOfficerRole: "Proprietor & Grievance Officer",
    email: "grievance@thrishusornament.com",
    emailHref: "mailto:grievance@thrishusornament.com",
    phoneDisplay: "+91 91235 62722",
    phoneHref: "tel:+919123562722",
    whatsappUrl: "https://wa.me/919123562722",
    orderAcceptanceSchedule:
      "Orders accepted and processed 7 days a week including Sundays (courier pickup follows Shiprocket working days).",
    supportHours:
      "Monday–Saturday, 10:00 AM – 6:00 PM IST (Closed on Sundays)",
  },
  shipping: {
    countryScope: "India only (no international shipping)",
    baseFeeInr: 40,
    baseFeePaise: 4000,
    codConfirmationThresholdInr: 2999,
    standardDispatchWindow: "1–2 business days",
    bridalBulkDispatchWindow: "2–4 business days",
  },
  returns: {
    windowDays: 7,
    defectivePickupFeeInr: 0,
    changeOfMindPickupFeeInr: 40,
    inspectionWindow: "2–3 business days (Monday–Saturday, closed Sundays)",
    razorpayProcessingDays: "3–5 working days",
    bankCreditDays: "5–7 working days",
    maxChangeOfMindExchangesPerOrder: 1,
  },
  grievanceRedressal: {
    acknowledgementSla:
      "48 hours with a dedicated ticket number and a written copy of the recorded complaint",
    resolutionSla: "1 month from the date of receipt of the complaint",
    nchHelpline: "1915",
    nchWhatsapp: "8800001915",
    nchUrl: "https://consumerhelpline.gov.in",
    eJagritiLabel: "e-Jagriti",
  },
} as const;

export const STATUTORY_GRIEVANCE_POINTS: readonly string[] = [
  `Grievance Officer: ${BUSINESS_INFO.support.grievanceOfficerName}, ${BUSINESS_INFO.support.grievanceOfficerRole} — ${BUSINESS_INFO.legalEntity}.`,
  `Contact Channels: Email ${BUSINESS_INFO.support.email} | Phone & WhatsApp ${BUSINESS_INFO.support.phoneDisplay} (${BUSINESS_INFO.support.whatsappUrl}).`,
  `Support Hours: ${BUSINESS_INFO.support.supportHours}. ${BUSINESS_INFO.support.orderAcceptanceSchedule}`,
  `Registered Address: ${BUSINESS_INFO.registeredAddress}.`,
  `Acknowledgement & Resolution SLA: Every grievance is acknowledged within ${BUSINESS_INFO.grievanceRedressal.acknowledgementSla}, and resolved within ${BUSINESS_INFO.grievanceRedressal.resolutionSla}.`,
  `Consumer Escalation: If you remain unsatisfied or your grievance is not resolved within the statutory timeline, you may escalate to the National Consumer Helpline (NCH) at ${BUSINESS_INFO.grievanceRedressal.nchHelpline}, via WhatsApp at ${BUSINESS_INFO.grievanceRedressal.nchWhatsapp}, online at ${BUSINESS_INFO.grievanceRedressal.nchUrl}, or through the ${BUSINESS_INFO.grievanceRedressal.eJagritiLabel} consumer dispute portal.`,
] as const;
