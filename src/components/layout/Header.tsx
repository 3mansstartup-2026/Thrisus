import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { IconButton } from "@/components/ui/IconButton";
import {
  BagIcon,
  CrownCrestIcon,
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
 * Sticky storefront header. Mobile viewports (360px/390px) display thumb-safe
 * menu/search triggers on the left, the THRISUS Champagne Gold crest wordmark
 * centered, and wishlist/bag actions on the right. Desktop expands inline links.
 */
export function Header({
  isMenuOpen,
  isSearchOpen,
  onOpenMenu,
  onOpenSearch,
  bagCount = 0,
  wishlistCount = 0,
}: HeaderProps) {
  return (
    <header className="thrisus-header">
      <Container className="thrisus-header__row">
        <div className="thrisus-header__group">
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

          <IconButton
            aria-label="Search jewelry catalog"
            aria-expanded={isSearchOpen}
            aria-controls="thrisus-search-drawer"
            onClick={onOpenSearch}
            data-testid="header-search-trigger"
          >
            <SearchIcon />
          </IconButton>
        </div>

        <Link
          href="/"
          className="thrisus-brand-link"
          aria-label="THRISUS Royal Adornments — Home"
        >
          <span className="thrisus-brand-crest" aria-hidden="true">
            <CrownCrestIcon />
          </span>
          <span className="thrisus-brand-text">
            <span className="thrisus-brand-wordmark">THRISUS</span>
            <span className="thrisus-brand-submark">Royal Adornments</span>
          </span>
        </Link>

        <nav className="thrisus-desktop-nav" aria-label="Primary navigation">
          <ul className="thrisus-desktop-nav__list">
            {PRIMARY_NAV_LINKS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="thrisus-desktop-nav__link">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="thrisus-header__group thrisus-header__group--right">
          <IconButton
            href="/wishlist"
            aria-label={`Wishlist (${wishlistCount} saved items)`}
            badgeCount={wishlistCount}
            data-testid="header-wishlist-link"
          >
            <HeartIcon />
          </IconButton>

          <IconButton
            href="/account"
            aria-label="Customer account and sign in"
            className="thrisus-header__account-desktop"
            data-testid="header-account-link"
          >
            <UserIcon />
          </IconButton>

          <IconButton
            href="/cart"
            aria-label={`Shopping bag (${bagCount} items)`}
            badgeCount={bagCount}
            data-testid="header-bag-link"
          >
            <BagIcon />
          </IconButton>
        </div>
      </Container>
    </header>
  );
}
