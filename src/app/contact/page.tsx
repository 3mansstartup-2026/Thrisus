import type { Metadata } from "next";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { Button } from "@/components/ui/Button";
import { BUSINESS_INFO } from "@/lib/legal/business-info";

export const metadata: Metadata = {
  title: `Contact & Grievance Support | ${BUSINESS_INFO.brandName}`,
  description: `Official customer care, bridal styling inquiry, and statutory grievance redressal contacts for ${BUSINESS_INFO.brandName} (${BUSINESS_INFO.legalEntity}).`,
  robots: { index: true, follow: true },
};

/**
 * Public support, bridal inquiry, and statutory grievance contact route (`/contact`).
 */
export default function ContactPage() {
  return (
    <StorefrontShell>
      <div
        className="thrisus-account-page"
        data-testid="contact-page"
        style={{
          backgroundColor: "#fdf9f2",
          color: "#250045",
          borderRadius: "1rem",
          padding: "clamp(1rem, 3vw, 2rem)",
          border: "1px solid rgba(121, 89, 5, 0.25)",
        }}
      >
        <div
          className="thrisus-account-header"
          style={{
            borderBottom: "1px solid rgba(121, 89, 5, 0.2)",
            paddingBottom: "1rem",
          }}
        >
          <div>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "0.25rem 0.75rem",
                borderRadius: "9999px",
                backgroundColor: "#250045",
                color: "#fdd177",
                fontSize: "0.75rem",
                fontWeight: 700,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                marginBottom: "0.5rem",
              }}
            >
              Effective {BUSINESS_INFO.effectiveDate}
            </span>
            <h1 style={{ color: "#250045", margin: "0.25rem 0 0.5rem" }}>
              Contact, Bridal Inquiry &amp; Grievance Support
            </h1>
            <p className="auth-lead" style={{ color: "#3d1a5e", margin: 0 }}>
              Reach {BUSINESS_INFO.brandName} ({BUSINESS_INFO.legalEntity}) for
              order assistance, returns/exchanges, bridal styling, or statutory
              grievance redressal.
            </p>
          </div>
        </div>

        <div className="thrisus-admin-cards" style={{ gap: "1rem" }}>
          <section
            className="smoke-card"
            style={{
              backgroundColor: "#fffcf7",
              border: "1px solid rgba(121, 89, 5, 0.25)",
              borderLeft: "4px solid #795905",
            }}
          >
            <h2 style={{ color: "#250045", marginTop: 0 }}>
              Official Support &amp; Grievance Officer
            </h2>
            <ul
              style={{
                margin: "0.5rem 0 0",
                paddingLeft: "1.25rem",
                display: "grid",
                gap: "0.55rem",
                lineHeight: 1.6,
              }}
            >
              <li>
                <strong>Legal Entity:</strong> {BUSINESS_INFO.legalEntity}
              </li>
              <li>
                <strong>Proprietor &amp; Grievance Officer:</strong>{" "}
                {BUSINESS_INFO.support.grievanceOfficerName}
              </li>
              <li>
                <strong>Email:</strong>{" "}
                <a
                  href={BUSINESS_INFO.support.emailHref}
                  style={{ color: "#795905", fontWeight: 700 }}
                >
                  {BUSINESS_INFO.support.email}
                </a>
              </li>
              <li>
                <strong>Phone &amp; WhatsApp:</strong>{" "}
                <a
                  href={BUSINESS_INFO.support.phoneHref}
                  style={{ color: "#795905", fontWeight: 700 }}
                >
                  {BUSINESS_INFO.support.phoneDisplay}
                </a>{" "}
                &bull;{" "}
                <a
                  href={BUSINESS_INFO.support.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#795905", fontWeight: 700 }}
                >
                  Chat on WhatsApp
                </a>
              </li>
              <li>
                <strong>Customer Care, Return &amp; Grievance Hours:</strong>{" "}
                {BUSINESS_INFO.support.supportHours}
              </li>
              <li>
                <strong>Order Processing Schedule:</strong>{" "}
                {BUSINESS_INFO.support.orderAcceptanceSchedule}
              </li>
              <li>
                <strong>Registered Address:</strong>{" "}
                {BUSINESS_INFO.registeredAddress}
              </li>
            </ul>
          </section>

          <section
            className="smoke-card"
            style={{
              backgroundColor: "#fffcf7",
              border: "1px solid rgba(121, 89, 5, 0.25)",
              borderLeft: "4px solid #250045",
            }}
          >
            <h2 style={{ color: "#250045", marginTop: 0 }}>
              Statutory Grievance Redressal SLA
            </h2>
            <ul
              style={{
                margin: "0.5rem 0 0",
                paddingLeft: "1.25rem",
                display: "grid",
                gap: "0.55rem",
                lineHeight: 1.6,
              }}
            >
              <li>
                <strong>Acknowledgement:</strong> Within{" "}
                {BUSINESS_INFO.grievanceRedressal.acknowledgementSla}.
              </li>
              <li>
                <strong>Resolution:</strong> Within{" "}
                {BUSINESS_INFO.grievanceRedressal.resolutionSla}.
              </li>
              <li>
                <strong>Consumer Helpline Escalation:</strong> National Consumer
                Helpline ({BUSINESS_INFO.grievanceRedressal.nchHelpline}),
                WhatsApp {BUSINESS_INFO.grievanceRedressal.nchWhatsapp},{" "}
                <a
                  href={BUSINESS_INFO.grievanceRedressal.nchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#795905", fontWeight: 600 }}
                >
                  consumerhelpline.gov.in
                </a>
                , or {BUSINESS_INFO.grievanceRedressal.eJagritiLabel}.
              </li>
            </ul>
          </section>

          <section className="smoke-card smoke-card--lavender">
            <h2>Self-Service Order &amp; Policy Shortcuts</h2>
            <p>
              Use your signed-in order history to inspect Razorpay confirmation
              and Shiprocket courier updates, or review our finalized legal
              policies directly.
            </p>
            <div
              className="thrisus-plp__empty-actions"
              style={{ justifyContent: "flex-start", marginTop: "1rem" }}
            >
              <Button href="/account/orders" variant="primary">
                Order History &amp; Tracking
              </Button>
              <Button href="/policies/shipping" variant="outline">
                Shipping &amp; Delivery Policy
              </Button>
              <Button href="/policies/returns" variant="outline">
                Return, Refund &amp; Cancellation
              </Button>
            </div>
          </section>
        </div>
      </div>
    </StorefrontShell>
  );
}
