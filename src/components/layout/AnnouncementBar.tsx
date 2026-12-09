import { Container } from "@/components/ui/Container";

export interface AnnouncementBarProps {
  message?: string;
}

/**
 * Top announcement bar in Royal Plum (#3B1A5A) with centered uppercase copy
 * and deep plum/gold currency-language pill matching the reference storefront.
 */
export function AnnouncementBar({
  message = "FREE SHIPPING ACROSS INDIA • HANDCRAFTED ROYAL ADORNMENTS",
}: AnnouncementBarProps) {
  return (
    <div className="thrisus-announcement" role="region" aria-label="Store announcements">
      <Container className="thrisus-announcement__inner">
        <p className="thrisus-announcement__text">
          <span className="thrisus-announcement__accent">THRISUS</span>{" "}
          <span>{message}</span>
        </p>
        <span
          className="thrisus-announcement__locale"
          aria-label="Currency Indian Rupee, English"
        >
          INR ₹ • EN
        </span>
      </Container>
    </div>
  );
}
