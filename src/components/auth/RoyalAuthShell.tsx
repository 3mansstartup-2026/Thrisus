"use client";

import type { ReactNode } from "react";
import { useLanguage } from "@/components/layout/LanguageContext";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  BagIcon,
  HeartIcon,
  ShieldCheckIcon,
} from "@/components/ui/icons";

export interface RoyalAuthShellProps {
  variant?: "signIn" | "signUp";
  eyebrow: string;
  headingId: string;
  heading: string;
  badge: string;
  lead: string;
  children: ReactNode;
}

/**
 * Shared Deep Royal Velvet Plum hero crest banner, overlapping card, and
 * 3-item Member Privileges strip for customer sign-in and sign-up routes.
 */
export function RoyalAuthShell({
  variant,
  eyebrow,
  headingId,
  heading,
  badge,
  lead,
  children,
}: RoyalAuthShellProps) {
  const { t } = useLanguage();

  const resolvedEyebrow = variant ? t.auth.memberAccess : eyebrow;
  const resolvedHeading =
    variant === "signIn"
      ? t.auth.signInHeading
      : variant === "signUp"
      ? t.auth.signUpHeading
      : heading;
  const resolvedBadge =
    variant === "signIn"
      ? t.auth.signInBadge
      : variant === "signUp"
      ? t.auth.signUpBadge
      : badge;
  const resolvedLead =
    variant === "signIn"
      ? t.auth.signInLead
      : variant === "signUp"
      ? t.auth.signUpLead
      : lead;

  const memberPrivileges = [
    {
      title: t.auth.privilegeWishlistTitle,
      description: t.auth.privilegeWishlistDesc,
      icon: "heart" as const,
    },
    {
      title: t.auth.privilegeTrackingTitle,
      description: t.auth.privilegeTrackingDesc,
      icon: "bag" as const,
    },
    {
      title: t.auth.privilegeCheckoutTitle,
      description: t.auth.privilegeCheckoutDesc,
      icon: "shield" as const,
    },
  ];

  return (
    <div className="thrisus-account-page thrisus-auth-shell">
      <div className="thrisus-auth-hero">
        <div className="thrisus-auth-hero__logo-wrap">
          <BrandLogo variant="full" surface="dark" priority />
        </div>
        <p className="thrisus-auth-hero__eyebrow">{resolvedEyebrow}</p>
        <h1 id={headingId} className="thrisus-auth-hero__title">
          {resolvedHeading}
        </h1>
        <p className="thrisus-auth-hero__lead">{resolvedLead}</p>
      </div>

      <section
        className="auth-card thrisus-auth-card"
        aria-labelledby={headingId}
      >
        <div className="thrisus-auth-card__badge-row">
          <span className="smoke-badge">{resolvedBadge}</span>
        </div>
        {children}
      </section>

      <section
        className="thrisus-auth-privileges"
        aria-label="Member privileges"
      >
        {memberPrivileges.map((item) => (
          <div key={item.icon} className="thrisus-auth-privilege">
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
