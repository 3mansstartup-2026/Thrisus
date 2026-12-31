import type { ReactNode } from "react";

interface PromisePillar {
  id: string;
  title: string;
  description: string;
  icon: ReactNode;
}

const PROMISE_PILLARS: readonly PromisePillar[] = [
  {
    id: "artisan-detail",
    title: "Curated Craftsmanship",
    description:
      "Lightweight imitation silhouettes finished cleanly for multi-hour wedding ceremonies.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path d="M12 2 15.5 8.5 22 9.3 17 14l1.2 6.5L12 17.3 5.8 20.5 7 14 2 9.3l6.5-.8Z" />
      </svg>
    ),
  },
  {
    id: "material-clarity",
    title: "Transparent Materials",
    description:
      "Every published piece shares reviewed base alloy, plating finish, and care guidance.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path d="M6 3h12l4 6-10 13L2 9Z" />
        <path d="M2 9h20" />
      </svg>
    ),
  },
  {
    id: "comfort-alloy",
    title: "Smooth-Edge Comfort",
    description:
      "Balanced necklaces and earrings selected to pair smoothly against silk sarees and dupattas.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <path d="M12 3 4 7v5c0 5 3.5 8.5 8 9 4.5-.5 8-4 8-9V7l-8-4Z" />
      </svg>
    ),
  },
  {
    id: "protective-packaging",
    title: "Protective Packaging",
    description:
      "Cushioned protective packaging paired with clear dry-cloth care notes for every order.",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <rect x="3" y="8" width="18" height="12" rx="2" />
        <path d="M12 8v12" />
        <path d="M3 12h18" />
      </svg>
    ),
  },
] as const;

/**
 * Reference "The Thrisus Promise" centered white card displaying a 2x2 grid
 * of circular icon medallions with safe, verified craft & presentation highlights.
 */
export function ThrisusPromiseSection() {
  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="thrisus-promise-heading"
      data-testid="home-promise-card"
    >
      <div className="thrisus-promise-card">
        <p className="thrisus-promise-card__eyebrow">ARTISANAL HERITAGE</p>
        <h2 id="thrisus-promise-heading" className="thrisus-promise-card__title">
          The THRISHU’S Promise
        </h2>

        <div className="thrisus-promise-grid">
          {PROMISE_PILLARS.map((pillar) => (
            <div key={pillar.id} className="thrisus-promise-item">
              <span className="thrisus-promise-item__icon">{pillar.icon}</span>
              <h3 className="thrisus-promise-item__title">{pillar.title}</h3>
              <p className="thrisus-promise-item__desc">{pillar.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
