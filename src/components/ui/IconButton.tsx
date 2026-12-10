import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from "react";

interface SharedIconButtonProps {
  "aria-label": string;
  badgeCount?: number;
  badgeTone?: "gold" | "wishlist";
  className?: string;
  children: ReactNode;
}

type IconButtonActionProps = SharedIconButtonProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
    ref?: Ref<HTMLButtonElement>;
  };

type IconButtonLinkProps = SharedIconButtonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string;
    ref?: Ref<HTMLAnchorElement>;
  };

export type IconButtonProps = IconButtonActionProps | IconButtonLinkProps;

/**
 * Touch-safe icon control (>= 44x44 CSS px) requiring an explicit `aria-label`.
 */
export function IconButton(props: IconButtonProps) {
  const { badgeCount, badgeTone = "gold", className, children, ...rest } = props;
  const classes = ["thrisus-icon-btn", className ?? ""].filter(Boolean).join(" ");

  const badge =
    typeof badgeCount === "number" && badgeCount > 0 ? (
      <span
        className={`thrisus-icon-btn__count${
          badgeTone === "wishlist" ? " thrisus-icon-btn__count--wishlist" : ""
        }`}
        aria-hidden="true"
      >
        {badgeCount > 99 ? "99+" : badgeCount}
      </span>
    ) : null;

  if ("href" in props && typeof props.href === "string") {
    const { href, ...linkProps } = rest as Omit<
      IconButtonLinkProps,
      keyof SharedIconButtonProps
    >;
    return (
      <Link href={href} className={classes} {...linkProps}>
        {children}
        {badge}
      </Link>
    );
  }

  const buttonProps = rest as Omit<
    IconButtonActionProps,
    keyof SharedIconButtonProps
  >;
  return (
    <button
      type={buttonProps.type ?? "button"}
      className={classes}
      {...buttonProps}
    >
      {children}
      {badge}
    </button>
  );
}
