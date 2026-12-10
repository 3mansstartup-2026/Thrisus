import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "gold" | "burnished";
export type ButtonSize = "sm" | "md" | "lg";

interface SharedProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

type ActionButtonProps = SharedProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type LinkButtonProps = SharedProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string;
  };

export type ButtonProps = ActionButtonProps | LinkButtonProps;

function buildButtonClassName(
  variant: ButtonVariant,
  size: ButtonSize,
  fullWidth: boolean,
  className?: string
): string {
  return [
    "thrisus-btn",
    `thrisus-btn--${variant}`,
    size !== "md" ? `thrisus-btn--${size}` : "",
    fullWidth ? "thrisus-btn--full" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Primary THRISUS action control supporting `<button>` and Next.js `<Link>`.
 * Guarantees a minimum 44x44 CSS px touch target across all variants.
 */
export function Button(props: ButtonProps) {
  const {
    variant = "primary",
    size = "md",
    fullWidth = false,
    className,
    children,
    ...rest
  } = props;

  const classes = buildButtonClassName(variant, size, fullWidth, className);

  if ("href" in props && typeof props.href === "string") {
    const { href, ...linkProps } = rest as Omit<LinkButtonProps, keyof SharedProps>;
    return (
      <Link href={href} className={classes} {...linkProps}>
        {children}
      </Link>
    );
  }

  const buttonProps = rest as Omit<ActionButtonProps, keyof SharedProps>;
  return (
    <button
      type={buttonProps.type ?? "button"}
      className={classes}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
