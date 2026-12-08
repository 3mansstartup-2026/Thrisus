import Link from "next/link";
import type { ReactNode } from "react";

interface TrustItem {
  id: string;
  title: string;
  detail: string;
  href: string;
  icon: ReactNode;
}

const TRUST_ITEMS: readonly TrustItem[] = [
  {
    id: "anti-tarnish",
    title: "Anti-Tarnish Finish",
    detail: "Protective lacquer coating with easy dry-cloth care",
    href: "/policies/care",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M12 3 4 7v5c0 5 3.5 8.5 8 9 4.5-.5 8-4 8-9V7l-8-4Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    id: "skin-friendly",
    title: "Skin-Friendly Craft",
    detail: "Smooth-finished alloys selected for comfortable wear",
    href: "/policies/care",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z" />
      </svg>
    ),
  },
  {
    id: "velvet-box",
    title: "Velvet Keepsake Box",
    detail: "Packed in a cushioned THRISUS presentation box",
    href: "/policies/shipping",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <rect x="3" y="8" width="18" height="12" rx="2" />
        <path d="M12 8v12" />
        <path d="M3 12h18" />
        <path d="M8 8c0-2 1.5-3 4-3s4 1 4 3" />
      </svg>
    ),
  },
  {
    id: "exchange",
    title: "7-Day Exchange",
    detail: "Eligible unworn items covered under store exchange terms",
    href: "/policies/returns",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
        <path d="M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
        <path d="M3 21v-5h5" />
      </svg>
    ),
  },
] as const;

/**
 * Brand Promise & Trust Ribbon rendered with Champagne Gold line icons
 * in a 2x2 mobile grid scaling to 4 columns on tablet/desktop.
 */
export function TrustRibbon() {
  return (
    <section
      className="thrisus-home-section"
      aria-label="THRISUS craft and service promises"
      data-testid="home-trust-ribbon"
    >
      <ul className="thrisus-trust-ribbon">
        {TRUST_ITEMS.map((item) => (
          <li key={item.id} className="thrisus-trust-ribbon__item">
            <Link href={item.href} className="thrisus-trust-ribbon__link">
              <span className="thrisus-trust-ribbon__icon">{item.icon}</span>
              <span className="thrisus-trust-ribbon__title">{item.title}</span>
              <span className="thrisus-trust-ribbon__detail">{item.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
