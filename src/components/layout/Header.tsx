import Link from "next/link";
import { useLanguage } from "@/components/layout/LanguageContext";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Container } from "@/components/ui/Container";
import { IconButton } from "@/components/ui/IconButton";
import {
  BagIcon,
  HeartIcon,
  MenuIcon,
  SearchIcon,
  UserIcon,
} from "@/components/ui/icons";
import { PRIMARY_NAV_LINKS } from "@/components/layout/navigation-data";

export interface HeaderProps {
  isMenuOpen: boolean;
  isSearchOpen: boolean;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  bagCount?: number;
  wishlistCount?: number;
}

/**
 * Sticky frosted-ivory storefront header matching the clean centered wordmark,
 * Champagne Gold SVG crest, subtle gold ROYAL ADORNMENTS sub-caption, thumb-safe
 * icon buttons, and overflow-free 360px mobile layout expanding to inline navigation on desktop.
 */
export function Header({
  isMenuOpen,
  isSearchOpen,
  onOpenMenu,
  onOpenSearch,
  bagCount = 0,
  wishlistCount = 0,
}: HeaderProps) {
  const { t } = useLanguage();
  const navLabelByHref: Record<string, string> = {
    "/collections/new-arrivals": t.nav.newArrivals,
    "/collections/bridal": t.nav.bridalSets,
    "/collections/necklaces": t.nav.necklaces,
    "/collections/earrings": t.nav.earrings,
    "/collections/bangles": t.nav.bangles,
  };

  return (
    <header className="thrisus-header">
      <Container className="thrisus-header__row">
        <div className="thrisus-header__left">
          <IconButton
            aria-label="Open navigation menu"
            aria-expanded={isMenuOpen}
            aria-controls="thrisus-mobile-nav-drawer"
            className="thrisus-header__menu-btn"
            onClick={onOpenMenu}
            data-testid="header-menu-trigger"
          >
            <MenuIcon />
          </IconButton>

          <nav className="thrisus-desktop-nav" aria-label="Primary navigation">
            <ul className="thrisus-desktop-nav__list">
              {PRIMARY_NAV_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="thrisus-desktop-nav__link">
                    {navLabelByHref[item.href] ?? item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Link
          href="/"
          className="thrisus-brand-link"
          aria-label="THRISHU’S ORNAMENTS — Home"
        >
          <BrandLogo variant="lockup" surface="light" priority />
        </Link>

        <div className="thrisus-header__group thrisus-header__group--right">
          <IconButton
            aria-label="Search jewelry catalog"
            aria-expanded={isSearchOpen}
            aria-controls="thrisus-search-drawer"
            onClick={onOpenSearch}
            data-testid="header-search-trigger"
          >
            <SearchIcon />
          </IconButton>

          <IconButton
            href="/wishlist"
            aria-label={`Wishlist (${wishlistCount} saved items)`}
            badgeCount={wishlistCount}
            badgeTone="wishlist"
            data-testid="header-wishlist-link"
          >
            <HeartIcon />
          </IconButton>

          <IconButton
            href="/cart"
            aria-label={`Shopping bag (${bagCount} items)`}
            badgeCount={bagCount}
            badgeTone="gold"
            data-testid="header-bag-link"
          >
            <BagIcon />
          </IconButton>

          <IconButton
            href="/account"
            aria-label="Customer account and sign in"
            className="thrisus-header__account-desktop thrisus-header__account-pill"
            data-testid="header-account-link"
          >
            <UserIcon />
          </IconButton>
        </div>
      </Container>
    </header>
  );
}
