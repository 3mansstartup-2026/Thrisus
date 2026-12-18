"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useLanguage } from "@/components/layout/LanguageContext";

interface TrustItem {
  id: "shipping" | "cod" | "returns" | "velvetBox";
  href: string;
  icon: ReactNode;
}

const TRUST_ITEMS: readonly TrustItem[] = [
  {
    id: "shipping",
    href: "/policies/shipping",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path d="M10 17h4V5H2v12h3" />
        <path d="M14 8h4l4 4v5h-3" />
        <circle cx="7.5" cy="17.5" r="2.5" />
        <circle cx="16.5" cy="17.5" r="2.5" />
      </svg>
    ),
  },
  {
    id: "cod",
    href: "/policies/shipping",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    ),
  },
  {
    id: "returns",
    href: "/policies/returns",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
        <path d="M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
        <path d="M3 21v-5h5" />
      </svg>
    ),
  },
  {
    id: "velvetBox",
    href: "/policies/care",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="3" y="8" width="18" height="12" rx="2" />
        <path d="M12 8v12" />
        <path d="M3 12h18" />
        <path d="M8 8c0-2 1.5-3 4-3s4 1 4 3" />
      </svg>
    ),
  },
] as const;

/**
 * Elevated floating Trust Ribbon straddling the bottom edge of the full-bleed
 * hero banner, pairing soft ivory icon medallions with crisp labels and policy links.
 */
export function TrustRibbon() {
  const { t } = useLanguage();

  return (
    <section
      className="thrisus-trust-float-wrap"
      aria-label="THRISHU’S ORNAMENTS craft and service promises"
      data-testid="home-trust-ribbon"
    >
      <ul className="thrisus-trust-float">
        {TRUST_ITEMS.map((item) => (
          <li key={item.id} className="thrisus-trust-float__item">
            <Link href={item.href} className="thrisus-trust-float__link">
              <span className="thrisus-trust-float__icon">{item.icon}</span>
              <span className="thrisus-trust-float__title">{t.trust[item.id]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
