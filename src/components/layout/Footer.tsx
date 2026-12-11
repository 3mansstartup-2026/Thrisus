"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { CrownCrestIcon } from "@/components/ui/icons";
import {
  FOOTER_CARE_LINKS,
  FOOTER_SHOP_LINKS,
} from "@/components/layout/navigation-data";

const PAYMENT_BADGES = ["UPI", "RuPay", "Visa", "Mastercard", "Cash On Delivery"] as const;

/**
 * Responsive THRISUS storefront footer featuring the Deep Royal Velvet Plum
 * "Join the Royal Vault" newsletter card, multi-column navigation preserving exact
 * shop and care nav landmarks, and payment badges. Excludes staff/admin routes.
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
        <div className="thrisus-footer__vault-card">
          <div className="thrisus-footer__vault-copy">
            <span className="thrisus-footer__vault-eyebrow">
              <CrownCrestIcon width={14} height={14} />
              <span>Royal Vault</span>
            </span>
            <h2 className="thrisus-footer__vault-title">
              Join the Royal Vault
            </h2>
            <p className="thrisus-footer__vault-desc">
              Exclusive bridal curations, early access &amp; seasonal heirloom releases
              crafted in Jaipur.
            </p>
          </div>

          <div className="thrisus-footer__vault-form-wrap">
            <form
              className="thrisus-footer__newsletter-form"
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
                placeholder="Enter your royal email address"
                className="thrisus-footer__input"
              />
              <Button type="submit" variant="gold">
                Claim Privilege
              </Button>
            </form>
            {notice ? (
              <p className="thrisus-footer__status" role="status">
                {notice}
              </p>
            ) : null}
          </div>
        </div>

        <div className="thrisus-footer__grid">
          <div>
            <Link
              href="/"
              className="thrisus-footer__brand-link"
              aria-label="THRISUS Royal Adornments — Home"
            >
              <BrandLogo variant="footer" />
            </Link>
            <p className="thrisus-footer__brand-copy">
              Royal imitation adornments designed for bridal ceremonies, festive
              gatherings, and heirloom-inspired styling across India.
            </p>
            <Button href="/contact" variant="outline" size="sm">
              Bridal Styling Inquiry
            </Button>
          </div>

          <nav aria-label="Footer shop links">
            <h3 className="thrisus-footer__heading">Collections</h3>
            <ul className="thrisus-footer__link-list">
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
            <h3 className="thrisus-footer__heading">Care &amp; Policies</h3>
            <ul className="thrisus-footer__link-list">
              {FOOTER_CARE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="thrisus-footer__link">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="thrisus-footer__bottom">
          <span>© 2026 THRISUS Royal Adornments. All rights reserved.</span>
          <div className="thrisus-footer__payments" aria-label="Supported payment modes">
            {PAYMENT_BADGES.map((method) => (
              <span key={method} className="thrisus-footer__payment-pill">
                {method}
              </span>
            ))}
          </div>
          <span>Prices shown in INR (₹).</span>
        </div>
      </Container>
    </footer>
  );
}
