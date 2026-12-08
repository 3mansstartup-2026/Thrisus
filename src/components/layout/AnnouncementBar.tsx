import { Container } from "@/components/ui/Container";

export interface AnnouncementBarProps {
  message?: string;
}

/**
 * Top announcement strip styled in Deep Royal Velvet Plum (#2D0E45) with
 * Champagne Gold (#C6A365) accents and static region/currency indicator.
 */
export function AnnouncementBar({
  message = "Handcrafted Bridal & Festive Jewelry",
}: AnnouncementBarProps) {
  return (
    <div className="thrisus-announcement" role="region" aria-label="Store announcements">
      <Container className="thrisus-announcement__inner">
        <p className="thrisus-announcement__text">
          <span className="thrisus-announcement__accent">THRISUS</span>{" "}
          <span>{message}</span>
        </p>
        <span className="thrisus-announcement__locale" aria-label="Currency Indian Rupee, English">
          INR ₹ • EN
        </span>
      </Container>
    </div>
  );
}
