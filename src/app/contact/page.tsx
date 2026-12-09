import type { Metadata } from "next";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Contact & Bridal Styling Support | THRISUS Royal Adornments",
  description:
    "Pre-launch support and bridal styling inquiry guidance for THRISUS Royal Adornments.",
  robots: { index: false, follow: false },
};

/**
 * Public support and bridal inquiry landing route (`/contact`).
 * Deliberately omits fabricated emails, phone numbers, or business addresses until
 * official client contact details are approved for production release.
 */
export default function ContactPage() {
  return (
    <StorefrontShell>
      <div className="thrisus-account-page" data-testid="contact-page">
        <header className="thrisus-account-header">
          <div>
            <Badge tone="gold">
              Draft Storefront Notice — Pending Client Sign-Off
            </Badge>
            <h1>Contact &amp; Bridal Styling Inquiry</h1>
            <p className="auth-lead">
              Order tracking and pre-launch client support information for THRISUS
              Royal Adornments.
            </p>
          </div>
        </header>

        <div className="thrisus-admin-cards">
          <section className="smoke-card">
            <h2>Official Support Channels (Pending Launch Acceptance)</h2>
            <p>
              Verified brand support email, concierge phone/WhatsApp details,
              working hours, grievance contact, and registered business address
              are pending final client approval before production cutover and
              are intentionally omitted from this staging build.
            </p>
          </section>

          <section className="smoke-card smoke-card--lavender">
            <h2>Self-Service Order &amp; Collection Shortcuts</h2>
            <p>
              Use your signed-in order history to inspect Razorpay confirmation
              and Shiprocket courier updates, or browse curated bridal and festive
              collections directly.
            </p>
            <div
              className="thrisus-plp__empty-actions"
              style={{ justifyContent: "flex-start", marginTop: "1rem" }}
            >
              <Button href="/account/orders" variant="primary">
                Order History &amp; Tracking
              </Button>
              <Button href="/collections/bridal" variant="outline">
                Explore Bridal Sets
              </Button>
              <Button href="/policies/shipping" variant="outline">
                Shipping Policy Notice
              </Button>
            </div>
          </section>
        </div>
      </div>
    </StorefrontShell>
  );
}
