"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import {
  FOOTER_CARE_LINKS,
  FOOTER_SHOP_LINKS,
} from "@/components/layout/navigation-data";

/**
 * Responsive THRISUS storefront footer scaling from 1 column (360px/390px)
 * to 2 columns (tablet) and 4 columns (desktop). Excludes staff/admin links.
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
              Royal imitation adornments designed for bridal ceremonies, festive
              gatherings, and heirloom-inspired styling across India.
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

          <div className="thrisus-footer__newsletter">
            <h2 className="thrisus-footer__heading">Royal Dispatch</h2>
            <p className="thrisus-footer__brand-copy">
              Receive seasonal collection announcements and care notes.
            </p>
            <form
              className="thrisus-footer__newsletter-form"
              onSubmit={handleNewsletterSubmit}
            >
              <label htmlFor="thrisus-newsletter-email" className="thrisus-sr-only">
                Email address for newsletter
              </label>
              <input
                id="thrisus-newsletter-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="thrisus-footer__input"
              />
              <Button type="submit" variant="primary">
                Subscribe
              </Button>
            </form>
            {notice ? (
              <p className="thrisus-footer__status" role="status">
                {notice}
              </p>
            ) : null}
          </div>
        </div>

        <div className="thrisus-footer__bottom">
          <span>© 2026 THRISUS Royal Adornments. All rights reserved.</span>
          <span>Prices shown in INR (₹).</span>
        </div>
      </Container>
    </footer>
  );
}
