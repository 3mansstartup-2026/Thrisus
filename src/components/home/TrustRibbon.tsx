import Link from "next/link";
import type { ReactNode } from "react";

interface TrustItem {
  id: string;
  title: string;
  href: string;
  icon: ReactNode;
}

const TRUST_ITEMS: readonly TrustItem[] = [
  {
    id: "anti-tarnish",
    title: "Care Guide",
    href: "/policies/care",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path d="M12 3 4 7v5c0 5 3.5 8.5 8 9 4.5-.5 8-4 8-9V7l-8-4Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    id: "cod",
    title: "Cash On Delivery",
    href: "/policies/shipping",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    ),
  },
  {
    id: "exchange",
    title: "Exchange Info",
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
    id: "velvet-box",
    title: "Velvet Box",
    href: "/policies/shipping",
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
 * Floating Trust Bar overlapping the Hero bottom edge in a compact white card
 * matching the 4-across mobile/desktop quick-assurance row of the reference UI.
 */
export function TrustRibbon() {
  return (
    <section
      className="thrisus-trust-wrap"
      aria-label="THRISUS craft and service promises"
      data-testid="home-trust-ribbon"
    >
      <ul className="thrisus-trust-ribbon">
        {TRUST_ITEMS.map((item) => (
          <li key={item.id} className="thrisus-trust-ribbon__item">
            <Link href={item.href} className="thrisus-trust-ribbon__link">
              <span className="thrisus-trust-ribbon__icon">{item.icon}</span>
              <span className="thrisus-trust-ribbon__title">{item.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
