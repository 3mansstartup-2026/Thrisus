import type { ReactNode } from "react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  BagIcon,
  HeartIcon,
  ShieldCheckIcon,
} from "@/components/ui/icons";

export interface RoyalAuthShellProps {
  eyebrow: string;
  headingId: string;
  heading: string;
  badge: string;
  lead: string;
  children: ReactNode;
}

const MEMBER_PRIVILEGES = [
  {
    title: "Saved Wishlist",
    description: "Curate bridal sets & chokers across devices.",
    icon: "heart" as const,
  },
  {
    title: "Live Order Tracking",
    description: "Follow dispatch & velvet-box delivery updates.",
    icon: "bag" as const,
  },
  {
    title: "Faster Checkout",
    description: "Reuse verified addresses in one tap.",
    icon: "shield" as const,
  },
];

/**
 * Shared Deep Royal Velvet Plum hero crest banner, overlapping card, and
 * 3-item Member Privileges strip for customer sign-in and sign-up routes.
 */
export function RoyalAuthShell({
  eyebrow,
  headingId,
  heading,
  badge,
  lead,
  children,
}: RoyalAuthShellProps) {
  return (
    <div className="thrisus-account-page thrisus-auth-shell">
      <div className="thrisus-auth-hero">
        <div className="thrisus-auth-hero__logo-wrap">
          <BrandLogo variant="full" surface="dark" priority />
        </div>
        <p className="thrisus-auth-hero__eyebrow">{eyebrow}</p>
        <h1 id={headingId} className="thrisus-auth-hero__title">
          {heading}
        </h1>
        <p className="thrisus-auth-hero__lead">{lead}</p>
      </div>

      <section
        className="auth-card thrisus-auth-card"
        aria-labelledby={headingId}
      >
        <div className="thrisus-auth-card__badge-row">
          <span className="smoke-badge">{badge}</span>
        </div>
        {children}
      </section>

      <section
        className="thrisus-auth-privileges"
        aria-label="Member privileges"
      >
        {MEMBER_PRIVILEGES.map((item) => (
          <div key={item.title} className="thrisus-auth-privilege">
            <span className="thrisus-auth-privilege__icon" aria-hidden="true">
              {item.icon === "heart" ? (
                <HeartIcon width={17} height={17} />
              ) : item.icon === "bag" ? (
                <BagIcon width={17} height={17} />
              ) : (
                <ShieldCheckIcon width={17} height={17} />
              )}
            </span>
            <div className="thrisus-auth-privilege__copy">
              <h2>{item.title}</h2>
              <p>{item.description}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
