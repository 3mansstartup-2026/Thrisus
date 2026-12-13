import Image from "next/image";

export type BrandLogoVariant = "header" | "drawer" | "footer" | "hero" | "admin";

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  priority?: boolean;
  className?: string;
}

/**
 * Renders the official THRISUS transparent logo (`public/thirisus logo.png`)
 * directly without a filled background box across storefront, auth, and admin surfaces.
 */
export function BrandLogo({
  variant = "header",
  priority = false,
  className = "",
}: BrandLogoProps) {
  const variantClass = `thrisus-logo-plaque--${variant}`;
  return (
    <span
      className={`thrisus-logo-plaque ${variantClass}${className ? ` ${className}` : ""}`}
    >
      <span className="thrisus-logo-plaque__frame">
        <Image
          src="/thirisus%20logo.png"
          alt="THRISUS"
          width={2000}
          height={2000}
          unoptimized
          priority={priority}
          className="thrisus-logo-plaque__img"
        />
      </span>
    </span>
  );
}
