"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import {
  FOOTER_CARE_LINKS,
  FOOTER_SHOP_LINKS,
} from "@/components/layout/navigation-data";

const PAYMENT_BADGES = [
  "UPI",
  "RuPay",
  "Visa",
  "Mastercard",
  "Cash On Delivery",
] as const;

/**
 * Responsive THRISUS storefront footer combining the Royal Vault dispatch card,
 * collections & policy links, accepted payment chips, and mobile-first spacing.
 * Strictly excludes internal staff/admin links.
 */
export function Footer() {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const handleNewsletterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim()) {
      setNotice("Please enter an email address to join launch updates.");
      return;
    }
    setNotice("Newsletter enrollment opens alongside the live catalog launch.");
    setEmail("");
  };

  return (
    <footer className="thrisus-footer" data-testid="storefront-footer">
      <Container>
        <div className="thrisus-footer__grid">
          <div>
            <p className="thrisus-footer__brand-title">THRISUS</p>
            <p className="thrisus-footer__brand-copy">
              Royal imitation adornments crafted for bridal ceremonies, festive
              celebrations, and heirloom-inspired styling across India.
            </p>
            <Button href="/contact" variant="outline" size="sm">
              Bridal Styling Inquiry
            </Button>
          </div>

          <nav aria-label="Footer shop links">
            <h2 className="thrisus-footer__heading">Collections</h2>
            <ul className="thrisus-footer__list">
              {FOOTER_SHOP_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="thrisus-footer__link">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Footer care and policies">
            <h2 className="thrisus-footer__heading">Care &amp; Policies</h2>
            <ul className="thrisus-footer__list">
              {FOOTER_CARE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="thrisus-footer__link">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="thrisus-footer__vault-card">
            <div className="thrisus-footer__vault-icon" aria-hidden="true">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
            </div>
            <h2 className="thrisus-footer__vault-title">Join the Royal Vault</h2>
            <p className="thrisus-footer__vault-copy">
              Receive seasonal bridal curations, care notes, and launch alerts.
            </p>
            <form
              className="thrisus-footer__vault-form"
              onSubmit={handleNewsletterSubmit}
            >
              <label htmlFor="thrisus-newsletter-email" className="thrisus-sr-only">
                Email address for Royal Vault updates
              </label>
              <input
                id="thrisus-newsletter-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email address"
                className="thrisus-footer__vault-input"
              />
              <Button type="submit" variant="gold" fullWidth>
                Join Royal Vault
              </Button>
            </form>
            {notice ? (
              <p className="thrisus-footer__vault-status" role="status">
                {notice}
              </p>
            ) : null}
          </div>
        </div>

        <div className="thrisus-footer__payments" aria-label="Supported payment modes">
          {PAYMENT_BADGES.map((method) => (
            <span key={method} className="thrisus-footer__payment-pill">
              {method}
            </span>
          ))}
        </div>

        <div className="thrisus-footer__bottom">
          <span>© 2026 THRISUS Royal Adornments. All rights reserved.</span>
          <span>Prices shown in INR (₹).</span>
        </div>
      </Container>
    </footer>
  );
}
