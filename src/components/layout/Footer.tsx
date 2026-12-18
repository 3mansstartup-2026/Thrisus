"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useLanguage } from "@/components/layout/LanguageContext";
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
  const { languageOption, t, openModal } = useLanguage();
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
              <span>{t.footer.vaultEyebrow}</span>
            </span>
            <h2 className="thrisus-footer__vault-title">
              {t.footer.vaultTitle}
            </h2>
            <p className="thrisus-footer__vault-desc">
              {t.footer.vaultDesc}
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
                placeholder={t.footer.vaultPlaceholder}
                className="thrisus-footer__input"
              />
              <Button type="submit" variant="gold">
                {t.footer.vaultCta}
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
              aria-label="THRISHU’S ORNAMENTS — Home"
            >
              <BrandLogo variant="lockup" surface="light" />
            </Link>
            <p className="thrisus-footer__brand-copy">
              {t.footer.brandCopy}
            </p>
            <Button href="/contact" variant="outline" size="sm">
              {t.footer.bridalInquiry}
            </Button>
          </div>

          <nav aria-label="Footer shop links">
            <h3 className="thrisus-footer__heading">{t.footer.collections}</h3>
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
            <h3 className="thrisus-footer__heading">{t.footer.careAndPolicies}</h3>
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
          <span>© 2026 THRISHU’S ORNAMENTS. All rights reserved.</span>
          <div className="thrisus-footer__payments" aria-label="Supported payment modes">
            {PAYMENT_BADGES.map((method) => (
              <span key={method} className="thrisus-footer__payment-pill">
                {method}
              </span>
            ))}
          </div>
          <div className="thrisus-footer__locale-row">
            <span className="thrisus-footer__lang-label">{t.footer.languageLabel}</span>
            <button
              type="button"
              className="thrisus-footer__lang-btn"
              onClick={openModal}
              data-testid="footer-language-trigger"
            >
              <span>{languageOption.nativeLabel}</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="4" x2="14" y1="7" y2="7" />
                <line x1="18" x2="20" y1="7" y2="7" />
                <circle cx="16" cy="7" r="2" />
                <line x1="4" x2="6" y1="17" y2="17" />
                <line x1="10" x2="20" y1="17" y2="17" />
                <circle cx="8" cy="17" r="2" />
              </svg>
            </button>
            <span>Prices shown in INR (₹).</span>
          </div>
        </div>
      </Container>
    </footer>
  );
}
