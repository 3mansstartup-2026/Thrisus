import Image from "next/image";

export type BrandLogoVariant =
  | "full"
  | "mark"
  | "lockup"
  | "header"
  | "drawer"
  | "footer"
  | "hero"
  | "admin";

export type BrandLogoSurface = "dark" | "light";

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  surface?: BrandLogoSurface;
  priority?: boolean;
  className?: string;
}

type ResolvedKind = "full" | "mark" | "lockup";

function resolveKind(variant: BrandLogoVariant): ResolvedKind {
  if (variant === "full" || variant === "drawer" || variant === "footer" || variant === "hero") {
    return "full";
  }
  if (variant === "mark" || variant === "admin") {
    return "mark";
  }
  return "lockup";
}

function resolveSurface(
  variant: BrandLogoVariant,
  explicitSurface: BrandLogoSurface | undefined,
  kind: ResolvedKind
): BrandLogoSurface {
  if (explicitSurface) {
    return explicitSurface;
  }
  if (kind === "lockup" || variant === "header") {
    return "light";
  }
  return "dark";
}

/**
 * Renders the official THRISHU’S ORNAMENTS monogram and lockup assets:
 * - Dark surfaces (#250045 / #1E0836): renders transparent gold & white PNG directly with zero box.
 * - Light surfaces (#fdf9f2 / #ffffff): houses the TS monogram inside a refined #250045
 *   circular medallion badge paired with high-contrast #250045 / #795905 typography.
 */
export function BrandLogo({
  variant = "lockup",
  surface,
  priority = false,
  className = "",
}: BrandLogoProps) {
  const kind = resolveKind(variant);
  const resolvedSurface = resolveSurface(variant, surface, kind);
  const presetClass = `thrisus-logo-plaque--${variant}`;
  const surfaceClass = `thrisus-logo-plaque--surface-${resolvedSurface}`;

  if (kind === "full") {
    return (
      <span
        className={`thrisus-logo-plaque thrisus-logo-plaque--full ${presetClass} ${surfaceClass}${
          className ? ` ${className}` : ""
        }`}
      >
        <span className="thrisus-logo-plaque__full-frame">
          <Image
            src="/images/brand/thrishus-ornaments-full.png"
            alt="THRISHU’S ORNAMENTS"
            width={537}
            height={595}
            unoptimized
            priority={priority}
            className="thrisus-logo-plaque__full-img"
          />
        </span>
      </span>
    );
  }

  if (kind === "mark") {
    return (
      <span
        className={`thrisus-logo-plaque thrisus-logo-plaque--mark ${presetClass} ${surfaceClass}${
          className ? ` ${className}` : ""
        }`}
      >
        <span
          className={
            resolvedSurface === "light"
              ? "thrisus-brand-medallion thrisus-brand-medallion--mark"
              : "thrisus-brand-mark-bare"
          }
        >
          <Image
            src="/images/brand/thrishus-monogram-mark.png"
            alt="THRISHU’S ORNAMENTS"
            width={512}
            height={512}
            unoptimized
            priority={priority}
            className="thrisus-brand-mark-img"
          />
        </span>
      </span>
    );
  }

  return (
    <span
      className={`thrisus-logo-plaque thrisus-logo-plaque--lockup ${presetClass} ${surfaceClass}${
        className ? ` ${className}` : ""
      }`}
    >
      <span
        className={
          resolvedSurface === "light"
            ? "thrisus-brand-medallion"
            : "thrisus-brand-mark-bare thrisus-brand-mark-bare--lockup"
        }
        aria-hidden="true"
      >
        <Image
          src="/images/brand/thrishus-monogram-mark.png"
          alt=""
          width={512}
          height={512}
          unoptimized
          priority={priority}
          className="thrisus-brand-mark-img"
        />
      </span>
      <span className="thrisus-brand-lockup__text">
        <span className="thrisus-brand-lockup__wordmark">THRISHU’S</span>
        <span className="thrisus-brand-lockup__subrow">
          <span className="thrisus-brand-lockup__rule" aria-hidden="true" />
          <span className="thrisus-brand-lockup__subtitle">ORNAMENTS</span>
          <span className="thrisus-brand-lockup__rule" aria-hidden="true" />
        </span>
      </span>
    </span>
  );
}
