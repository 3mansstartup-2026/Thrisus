"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { signOutAction } from "@/app/auth/actions";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  BagIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  GemIcon,
  GridIcon,
  MenuIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparkleIcon,
  UserIcon,
} from "@/components/ui/icons";
import type {
  AdminSearchResultDTO,
  AdminShellCountsDTO,
} from "@/lib/admin/command-center-service";
import {
  hasAdminPermission,
  ROLE_LABELS,
  type AdminPermission,
} from "@/lib/admin/permissions";
import type { StaffRole } from "@/types/database.types";

interface AdminNavModule {
  href: string;
  label: string;
  permission: AdminPermission;
  hiddenForRoles?: readonly StaffRole[];
  badgeKey?: keyof AdminShellCountsDTO;
  icon: "grid" | "bag" | "gem" | "sparkle" | "user" | "shield";
}

const ADMIN_NAV_MODULES: readonly AdminNavModule[] = [
  {
    href: "/admin",
    label: "Overview",
    permission: "admin_access",
    icon: "grid",
  },
  {
    href: "/admin/orders",
    label: "Orders & Dispatch",
    permission: "orders_read",
    hiddenForRoles: ["catalog_manager", "digital_marketing"],
    badgeKey: "ordersPendingDispatch",
    icon: "bag",
  },
  {
    href: "/admin/catalog",
    label: "Catalog & Stock",
    permission: "catalog_read",
    badgeKey: "lowStockVariants",
    icon: "gem",
  },
  {
    href: "/admin/offers",
    label: "Coupons & Offers",
    permission: "catalog_read",
    badgeKey: "activeOffers",
    icon: "sparkle",
  },
  {
    href: "/admin/reviews",
    label: "Reviews & UGC",
    permission: "reviews_moderate",
    icon: "sparkle",
  },
  {
    href: "/admin/customers",
    label: "Customer Care",
    permission: "orders_read",
    hiddenForRoles: ["catalog_manager", "digital_marketing"],
    icon: "user",
  },
  {
    href: "/admin/settings",
    label: "Audit & Health",
    permission: "admin_access",
    badgeKey: "openExceptions",
    icon: "shield",
  },
] as const;

export interface AdminCommandShellProps {
  staffRole: StaffRole;
  displayName: string;
  counts?: AdminShellCountsDTO;
  children: ReactNode;
}

function renderRailIcon(kind: AdminNavModule["icon"]) {
  switch (kind) {
    case "bag":
      return <BagIcon width={18} height={18} />;
    case "gem":
      return <GemIcon width={18} height={18} />;
    case "sparkle":
      return <SparkleIcon width={18} height={18} />;
    case "user":
      return <UserIcon width={18} height={18} />;
    case "shield":
      return <ShieldCheckIcon width={18} height={18} />;
    default:
      return <GridIcon width={18} height={18} />;
  }
}

export function AdminCommandShell({
  staffRole,
  displayName,
  counts = {
    ordersPendingDispatch: 0,
    lowStockVariants: 0,
    activeOffers: 0,
    openExceptions: 0,
  },
  children,
}: AdminCommandShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] =
    useState<AdminSearchResultDTO | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const visibleLinks = ADMIN_NAV_MODULES.filter(
    (item) =>
      hasAdminPermission(staffRole, item.permission) &&
      (!item.hiddenForRoles || !item.hiddenForRoles.includes(staffRole))
  );

  const isCurrent = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    if (href === "/admin/settings") {
      return (
        pathname.startsWith("/admin/settings") ||
        pathname.startsWith("/admin/monitoring") ||
        pathname.startsWith("/admin/audit") ||
        pathname.startsWith("/admin/staff")
      );
    }
    if (href === "/admin/orders") {
      return (
        pathname.startsWith("/admin/orders") ||
        pathname.startsWith("/admin/shipping")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (event.key === "Escape") {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const frame = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(
          `/api/admin/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal, cache: "no-store" }
        );
        const json = (await res.json()) as {
          ok?: boolean;
          results?: AdminSearchResultDTO;
        };
        if (res.ok && json.ok && json.results) {
          setSearchResults(json.results);
        }
      } catch {
        // Ignore aborted or transient fetch errors
      } finally {
        setSearchLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchOpen, searchQuery]);

  return (
    <div
      className={`thrisus-cmd-shell${
        collapsed ? " thrisus-cmd-shell--collapsed" : ""
      }`}
      data-testid="admin-shell"
    >
      <a href="#admin-main-content" className="thrisus-skip-link">
        Skip to admin workspace
      </a>

      {/* Desktop 260px Collapsible Royal Plum Rail + Mobile Slide-Over Fallback */}
      {mobileMenuOpen ? (
        <div
          className="thrisus-cmd-backdrop"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      <aside
        id="thrisus-admin-mobile-nav"
        className={`thrisus-cmd-rail${
          mobileMenuOpen ? " thrisus-cmd-rail--open" : ""
        }`}
        aria-label="Admin navigation"
        data-testid={mobileMenuOpen ? "admin-mobile-nav" : undefined}
      >
        <div className="thrisus-cmd-rail__brand">
          <Link href="/admin" className="thrisus-cmd-rail__logo">
            <span className="thrisus-cmd-rail__crest" aria-hidden="true">
              <BrandLogo variant="admin" surface="dark" />
            </span>
            {!collapsed ? (
              <span className="thrisus-cmd-rail__wordmark">
                <strong>THRISHU’S</strong>
                <span>ORNAMENTS ADMIN</span>
              </span>
            ) : null}
          </Link>

          <button
            type="button"
            className="thrisus-cmd-collapse-btn"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRightIcon width={16} height={16} />
            ) : (
              <ChevronLeftIcon width={16} height={16} />
            )}
          </button>
        </div>

        <nav className="thrisus-cmd-rail__nav" aria-label="Command center modules">
          <ul className="thrisus-cmd-rail__list">
            {visibleLinks.map((item) => {
              const active = isCurrent(item.href);
              const badgeCount = item.badgeKey ? counts[item.badgeKey] : 0;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`thrisus-cmd-rail__link${
                      active ? " thrisus-cmd-rail__link--active" : ""
                    }`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    title={collapsed ? item.label : undefined}
                  >
                    <span className="thrisus-cmd-rail__icon" aria-hidden="true">
                      {renderRailIcon(item.icon)}
                    </span>
                    {!collapsed ? (
                      <span className="thrisus-cmd-rail__label">
                        {item.label}
                      </span>
                    ) : null}
                    {!collapsed && badgeCount > 0 ? (
                      <span className="thrisus-cmd-rail__badge">
                        {badgeCount}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="thrisus-cmd-rail__foot">
          {!collapsed ? (
            <div className="thrisus-cmd-actor">
              <span className="thrisus-cmd-actor__name">{displayName}</span>
              <span className="thrisus-cmd-actor__role">
                {ROLE_LABELS[staffRole]}
              </span>
            </div>
          ) : null}
          <Link href="/" className="thrisus-cmd-rail__store-link">
            {collapsed ? "↗" : "View Live Storefront ↗"}
          </Link>
        </div>
      </aside>

      <div className="thrisus-cmd-workspace">
        <header className="thrisus-cmd-topbar">
          <div className="thrisus-cmd-topbar__left">
            <button
              type="button"
              className="thrisus-cmd-mobile-toggle"
              aria-label={
                mobileMenuOpen
                  ? "Close admin navigation"
                  : "Open admin navigation"
              }
              aria-expanded={mobileMenuOpen}
              aria-controls="thrisus-admin-mobile-nav"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              data-testid="admin-mobile-menu-toggle"
            >
              {mobileMenuOpen ? (
                <CloseIcon width={20} height={20} />
              ) : (
                <MenuIcon width={20} height={20} />
              )}
            </button>

            <button
              type="button"
              className="thrisus-cmd-search-trigger"
              onClick={() => setSearchOpen(true)}
              data-testid="admin-global-search-trigger"
            >
              <SearchIcon width={16} height={16} />
              <span>Search orders, +91 phones, products...</span>
              <kbd>Ctrl K</kbd>
            </button>
          </div>

          <div className="thrisus-cmd-topbar__right">
            <span className="smoke-badge" data-testid="admin-role-badge">
              {ROLE_LABELS[staffRole]}
            </span>
            <Link
              href="/admin/orders"
              className="thrisus-cmd-quick-btn"
              data-testid="admin-quick-orders"
            >
              Orders
            </Link>
            <form action={signOutAction}>
              <button type="submit" className="thrisus-cmd-signout-btn">
                Sign out
              </button>
            </form>
          </div>
        </header>

        <main
          id="admin-main-content"
          className="thrisus-cmd-main"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>

      {/* Ctrl+K / Cmd+K Global Search Modal */}
      {searchOpen ? (
        <div
          className="thrisus-cmd-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Global admin search"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="thrisus-cmd-modal">
            <div className="thrisus-cmd-modal__head">
              <SearchIcon width={18} height={18} />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  if (!val.trim()) setSearchResults(null);
                }}
                placeholder="Search order #, +91 phone, customer email, or SKU/product..."
                className="thrisus-cmd-modal__input"
                data-testid="admin-global-search-input"
              />
              <button
                type="button"
                className="thrisus-cmd-modal__close"
                onClick={() => setSearchOpen(false)}
                aria-label="Close global search"
              >
                <CloseIcon width={18} height={18} />
              </button>
            </div>

            <div className="thrisus-cmd-modal__body">
              {!searchQuery.trim() ? (
                <p className="thrisus-cmd-modal__hint">
                  Type at least 1 character to search Supabase orders, customers,
                  and published jewelry pieces. Press Esc to close.
                </p>
              ) : searchLoading ? (
                <p className="thrisus-cmd-modal__hint">Searching vault...</p>
              ) : searchResults ? (
                <div className="thrisus-cmd-modal__groups">
                  {searchResults.orders.length > 0 ? (
                    <section>
                      <h3>Orders</h3>
                      <ul>
                        {searchResults.orders.map((o) => (
                          <li key={o.orderId}>
                            <Link
                              href={o.href}
                              onClick={() => setSearchOpen(false)}
                            >
                              <span>
                                <strong>#{o.orderNumber}</strong> •{" "}
                                {o.customerLabel}
                              </span>
                              <span className="thrisus-tabular">
                                {formatInrFromPaise(o.totalPaise)}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}

                  {searchResults.customers.length > 0 ? (
                    <section>
                      <h3>Customers</h3>
                      <ul>
                        {searchResults.customers.map((c) => (
                          <li key={c.id}>
                            <Link
                              href={c.href}
                              onClick={() => setSearchOpen(false)}
                            >
                              <span>
                                <strong>{c.name}</strong> • {c.contact}
                              </span>
                              <span>Care ↗</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}

                  {searchResults.products.length > 0 ? (
                    <section>
                      <h3>Products</h3>
                      <ul>
                        {searchResults.products.map((p) => (
                          <li key={p.id}>
                            <Link
                              href={p.href}
                              onClick={() => setSearchOpen(false)}
                            >
                              <span>
                                <strong>{p.title}</strong> ({p.slug})
                              </span>
                              <span>{p.status}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}

                  {searchResults.orders.length === 0 &&
                  searchResults.customers.length === 0 &&
                  searchResults.products.length === 0 ? (
                    <p className="thrisus-cmd-modal__hint">
                      No matching orders, customers, or products found for &ldquo;
                      {searchQuery}&rdquo;.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
