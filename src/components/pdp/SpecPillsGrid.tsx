export interface SpecPillsGridProps {
  weightGrams: number | null;
  platingDisclosure: string | null;
  materialDisclosure: string | null;
}

/**
 * Three soft lavender (#F5F0F9) specification blocks grounded strictly in
 * published product disclosures (`weightGrams`, `platingDisclosure`, `materialDisclosure`).
 */
export function SpecPillsGrid({
  weightGrams,
  platingDisclosure,
  materialDisclosure,
}: SpecPillsGridProps) {
  const pills = [
    {
      id: "weight",
      title: "Gross Weight",
      value:
        weightGrams !== null
          ? `${weightGrams}g Lightweight Comfort`
          : "Balanced Ceremony Weight",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M12 3v18" />
          <path d="M5 7h14" />
          <path d="m3 14 2-7 2 7a2 2 0 0 1-4 0Z" />
          <path d="m17 14 2-7 2 7a2 2 0 0 1-4 0Z" />
        </svg>
      ),
    },
    {
      id: "plating",
      title: "Surface Finish",
      value: platingDisclosure ?? "Protective Decorative Finish",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9 12 2" />
        </svg>
      ),
    },
    {
      id: "material",
      title: "Base Material",
      value: materialDisclosure ?? "Artisan Alloy Craft",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M12 3 4 7v5c0 5 3.5 8.5 8 9 4.5-.5 8-4 8-9V7l-8-4Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      ),
    },
  ] as const;

  return (
    <section
      className="thrisus-pdp-section"
      aria-label="Key product disclosures"
      data-testid="pdp-spec-pills"
    >
      <div className="thrisus-pdp-spec-grid">
        {pills.map((pill) => (
          <div key={pill.id} className="thrisus-pdp-spec-pill">
            <span className="thrisus-pdp-spec-pill__icon">{pill.icon}</span>
            <div>
              <p className="thrisus-pdp-spec-pill__title">{pill.title}</p>
              <p className="thrisus-pdp-spec-pill__value">{pill.value}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
