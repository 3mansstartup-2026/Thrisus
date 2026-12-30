/**
 * Public storefront navigation definitions for THRISUS Royal Adornments.
 * Strictly excludes internal staff routes (/admin) and customer-specific data.
 */
export interface NavLinkItem {
  label: string;
  href: string;
}

export const PRIMARY_NAV_LINKS: readonly NavLinkItem[] = [
  { label: "New Arrivals", href: "/collections/new-arrivals" },
  { label: "Bridal Sets", href: "/collections/bridal" },
  { label: "Necklaces", href: "/collections/necklaces" },
  { label: "Earrings", href: "/collections/earrings" },
  { label: "Bangles", href: "/collections/bangles" },
] as const;

export const DRAWER_DISCOVERY_LINKS: readonly NavLinkItem[] = [
  { label: "Home", href: "/" },
  { label: "Shop All Collections", href: "/collections" },
  ...PRIMARY_NAV_LINKS,
] as const;

export const DRAWER_CUSTOMER_LINKS: readonly NavLinkItem[] = [
  { label: "Wishlist", href: "/wishlist" },
  { label: "Shopping Bag", href: "/cart" },
  { label: "Account & Orders", href: "/account" },
] as const;

export const SEARCH_SUGGESTIONS: readonly NavLinkItem[] = [
  { label: "Bridal Chokers", href: "/search?q=bridal+choker" },
  { label: "Kundan Earrings", href: "/search?q=kundan+earrings" },
  { label: "Temple Necklaces", href: "/search?q=temple+necklace" },
  { label: "Festive Bangles", href: "/search?q=bangles" },
] as const;

export const FOOTER_SHOP_LINKS: readonly NavLinkItem[] = [
  { label: "New Arrivals", href: "/collections/new-arrivals" },
  { label: "Bridal Adornments", href: "/collections/bridal" },
  { label: "Necklaces & Chokers", href: "/collections/necklaces" },
  { label: "Earrings & Jhumkas", href: "/collections/earrings" },
  { label: "Bangles & Bracelets", href: "/collections/bangles" },
] as const;

export const FOOTER_CARE_LINKS: readonly NavLinkItem[] = [
  { label: "Shipping & Delivery Policy", href: "/policies/shipping" },
  { label: "Return, Refund & Cancellation", href: "/policies/returns" },
  { label: "Replacement & Exchange", href: "/policies/replacement-exchange" },
  { label: "Privacy Policy", href: "/policies/privacy" },
  { label: "Terms & Conditions", href: "/policies/terms" },
  { label: "Jewelry Care Guide", href: "/policies/care" },
  { label: "Contact & Grievance Support", href: "/contact" },
] as const;
