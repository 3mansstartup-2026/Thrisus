"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GridIcon,
  HeartIcon,
  HomeIcon,
  SearchIcon,
  UserIcon,
} from "@/components/ui/icons";

export interface MobileBottomNavProps {
  isSearchOpen: boolean;
  onOpenSearch: () => void;
}

/**
 * Thumb-reachable fixed mobile bottom navigation bar (hidden at >= 768px).
 * Provides 5 >= 44x44 CSS px targets: Home, Shop, Search, Wishlist, Account.
 */
export function MobileBottomNav({
  isSearchOpen,
  onOpenSearch,
}: MobileBottomNavProps) {
  const pathname = usePathname();

  const isCurrent = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      className="thrisus-bottom-nav"
      aria-label="Mobile storefront navigation"
      data-testid="mobile-bottom-nav"
    >
      <ul className="thrisus-bottom-nav__list">
        <li className="thrisus-bottom-nav__item">
          <Link
            href="/"
            className="thrisus-bottom-nav__action"
            aria-current={isCurrent("/") ? "page" : undefined}
          >
            <HomeIcon />
            <span>Home</span>
          </Link>
        </li>

        <li className="thrisus-bottom-nav__item">
          <Link
            href="/collections"
            className="thrisus-bottom-nav__action"
            aria-current={isCurrent("/collections") ? "page" : undefined}
          >
            <GridIcon />
            <span>Shop</span>
          </Link>
        </li>

        <li className="thrisus-bottom-nav__item">
          <button
            type="button"
            className="thrisus-bottom-nav__action"
            aria-label="Search jewelry catalog"
            aria-expanded={isSearchOpen}
            aria-controls="thrisus-search-drawer"
            onClick={onOpenSearch}
            data-testid="bottom-nav-search"
          >
            <SearchIcon />
            <span>Search</span>
          </button>
        </li>

        <li className="thrisus-bottom-nav__item">
          <Link
            href="/wishlist"
            className="thrisus-bottom-nav__action"
            aria-current={isCurrent("/wishlist") ? "page" : undefined}
          >
            <HeartIcon />
            <span>Wishlist</span>
          </Link>
        </li>

        <li className="thrisus-bottom-nav__item">
          <Link
            href="/account"
            className="thrisus-bottom-nav__action"
            aria-current={isCurrent("/account") ? "page" : undefined}
          >
            <UserIcon />
            <span>Account</span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
