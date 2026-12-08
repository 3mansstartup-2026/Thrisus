import type { ReactNode } from "react";

export interface SectionHeadingProps {
  id?: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}

/**
 * Editorial serif section heading with optional eyebrow label and trailing action.
 */
export function SectionHeading({
  id,
  eyebrow,
  title,
  subtitle,
  action,
  className,
}: SectionHeadingProps) {
  const classes = ["thrisus-section-heading", className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes}>
      <div>
        {eyebrow ? <p className="thrisus-section-heading__eyebrow">{eyebrow}</p> : null}
        <h2 id={id} className="thrisus-section-heading__title">
          {title}
        </h2>
        {subtitle ? <p className="thrisus-section-heading__subtitle">{subtitle}</p> : null}
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  );
}
