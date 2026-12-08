import type { ReactNode } from "react";

export type BadgeTone = "plum" | "gold" | "lavender" | "neutral";

export interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
  "data-testid"?: string;
}

/**
 * Compact status or category pill badge styled with THRISUS palette tokens.
 */
export function Badge({
  tone = "lavender",
  className,
  children,
  "data-testid": testId,
}: BadgeProps) {
  const classes = ["thrisus-badge", `thrisus-badge--${tone}`, className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} data-testid={testId}>
      {children}
    </span>
  );
}
