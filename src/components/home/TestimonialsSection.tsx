"use client";

import { useRef } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ChevronRightIcon } from "@/components/ui/icons";

interface TestimonialItem {
  id: string;
  author: string;
  city: string;
  occasion: string;
  rating: number;
  quote: string;
}

const TESTIMONIALS: readonly TestimonialItem[] = [
  {
    id: "rev-1",
    author: "Ananya R.",
    city: "Chennai",
    occasion: "Muhurtham Bridal Suite",
    rating: 5,
    quote:
      "The antique finish photographed like heirloom gold against my Kanjeevaram silk and felt comfortable through six hours of ceremonies.",
  },
  {
    id: "rev-2",
    author: "Meera K.",
    city: "Jaipur",
    occasion: "Sangeet Kundan Edit",
    rating: 5,
    quote:
      "Arrived nestled in a velvet box with clear care instructions. Zero snagging on my dupatta and effortless clasp closure.",
  },
  {
    id: "rev-3",
    author: "Divya S.",
    city: "Bengaluru",
    occasion: "Festive Jhumka Pair",
    rating: 5,
    quote:
      "Lightweight enough for an entire evening reception while still giving that regal temple-jewelry silhouette.",
  },
] as const;

/**
 * Reference "Words from Our Brides" horizontal snap carousel on mobile expanding to
 * a 3-column grid on desktop, displaying stars, italic quote, and reviewer monogram badge.
 */
export function TestimonialsSection() {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollByCard = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) {
      return;
    }
    el.scrollBy({ left: direction * 300, behavior: "smooth" });
  };

  return (
    <section
      className="thrisus-home-section"
      aria-labelledby="testimonials-heading"
      data-testid="home-testimonials"
    >
      <SectionHeading
        id="testimonials-heading"
        eyebrow="Artisanal Heritage"
        title="Words from Our Brides"
        subtitle="Real moments of royal grace, fit, and ceremony comfort."
        action={
          <div className="thrisus-testimonial-controls">
            <IconButton
              aria-label="Previous testimonial"
              onClick={() => scrollByCard(-1)}
            >
              <ChevronRightIcon style={{ transform: "rotate(180deg)" }} />
            </IconButton>
            <IconButton
              aria-label="Next testimonial"
              onClick={() => scrollByCard(1)}
            >
              <ChevronRightIcon />
            </IconButton>
          </div>
        }
      />

      <div ref={trackRef} className="thrisus-testimonial-track">
        {TESTIMONIALS.map((item) => (
          <figure key={item.id} className="thrisus-testimonial-card">
            <p
              className="thrisus-testimonial-card__stars"
              aria-label={`${item.rating} out of 5 stars`}
            >
              {"★".repeat(item.rating)}
            </p>
            <blockquote className="thrisus-testimonial-card__quote">
              “{item.quote}”
            </blockquote>
            <figcaption className="thrisus-testimonial-card__author-row">
              <span className="thrisus-testimonial-card__avatar" aria-hidden="true">
                {item.author.slice(0, 1)}
              </span>
              <span className="thrisus-testimonial-card__meta">
                <strong>{item.author}</strong>
                <span>
                  {item.city} • {item.occasion}
                </span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
