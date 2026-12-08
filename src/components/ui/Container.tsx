import type { ReactNode } from "react";

export interface ContainerProps {
  className?: string;
  children: ReactNode;
}

/**
 * Centered responsive layout container with mobile-first horizontal gutters.
 */
export function Container({ className, children }: ContainerProps) {
  const classes = ["thrisus-container", className ?? ""].filter(Boolean).join(" ");
  return <div className={classes}>{children}</div>;
}
