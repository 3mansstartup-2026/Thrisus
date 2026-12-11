"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { signOutAction } from "@/app/auth/actions";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { CloseIcon, MenuIcon } from "@/components/ui/icons";
import {
  hasAdminPermission,
  ROLE_LABELS,
  type AdminPermission,
} from "@/lib/admin/permissions";
import type { StaffRole } from "@/types/database.types";

interface AdminNavItem {
  href: string;
  label: string;
  permission: AdminPermission;
  hiddenForRoles?: readonly StaffRole[];
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { href: "/admin", label: "Overview", permission: "admin_access" },
  { href: "/admin/monitoring", label: "Monitoring", permission: "admin_access" },
  {
    href: "/admin/orders",
    label: "Order Lookup",
    permission: "orders_read",
    hiddenForRoles: ["catalog_manager"],
  },
  {
    href: "/admin/shipping",
    label: "Shiprocket",
    permission: "orders_read",
    hiddenForRoles: ["catalog_manager"],
  },
  { href: "/admin/catalog", label: "Catalog Ops", permission: "catalog_read" },
  { href: "/admin/operations", label: "Operations", permission: "catalog_read" },
  { href: "/admin/audit", label: "Audit Log", permission: "audit_read_own" },
  { href: "/admin/staff", label: "Staff Access", permission: "manage_staff" },
] as const;

export interface AdminShellProps {
  staffRole: StaffRole;
  displayName: string;
  children: ReactNode;
}

/**
 * Distinct operations shell for /admin.
 * Intentionally omits storefront customer bottom nav, bag, and wishlist state.
 * Optimized for desktop sidebar and thumb-reachable mobile order lookup.
 */
export function AdminShell({
  staffRole,
  displayName,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleLinks = ADMIN_NAV_ITEMS.filter(
    (item) =>
      hasAdminPermission(staffRole, item.permission) &&
      (!item.hiddenForRoles || !item.hiddenForRoles.includes(staffRole))
  );

  const isCurrent = (href: string) =>
    href === "/admin"
      ? pathname === "/admin"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="thrisus-admin-shell" data-testid="admin-shell">
      <a href="#admin-main-content" className="thrisus-skip-link">
        Skip to admin workspace
      </a>

      <header className="thrisus-admin-topbar">
        <div className="thrisus-admin-topbar__left">
          <button
            type="button"
            className="thrisus-admin-menu-btn"
            aria-label={mobileMenuOpen ? "Close admin navigation" : "Open admin navigation"}
            aria-expanded={mobileMenuOpen}
            aria-controls="thrisus-admin-mobile-nav"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            data-testid="admin-mobile-menu-toggle"
          >
            {mobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>

          <Link href="/admin" className="thrisus-admin-brand">
            <BrandLogo variant="admin" />
            <span className="thrisus-admin-brand__title">THRISUS Ops</span>
            <span className="smoke-badge" data-testid="admin-role-badge">
              {ROLE_LABELS[staffRole]}
            </span>
          </Link>
        </div>

        <div className="thrisus-admin-topbar__actions">
          <Link
            href="/admin/orders"
            className="thrisus-admin-quick-btn"
            data-testid="admin-quick-orders"
          >
            Orders
          </Link>

          <form action={signOutAction}>
            <button type="submit" className="thrisus-admin-signout-btn">
              Sign out
            </button>
          </form>
        </div>
      </header>

      {mobileMenuOpen ? (
        <nav
          id="thrisus-admin-mobile-nav"
          className="thrisus-admin-mobile-nav"
          aria-label="Mobile admin navigation"
          data-testid="admin-mobile-nav"
        >
          <ul className="thrisus-admin-nav-list">
            {visibleLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`thrisus-admin-nav-link${
                    isCurrent(item.href) ? " thrisus-admin-nav-link--active" : ""
                  }`}
                  aria-current={isCurrent(item.href) ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <div className="thrisus-admin-body">
        <aside className="thrisus-admin-sidebar" aria-label="Admin sidebar">
          <div className="thrisus-admin-actor">
            <p className="thrisus-admin-actor__label">Signed in staff</p>
            <p className="thrisus-admin-actor__name">{displayName}</p>
            <p className="thrisus-admin-actor__role">{ROLE_LABELS[staffRole]}</p>
          </div>

          <nav aria-label="Admin navigation">
            <ul className="thrisus-admin-nav-list">
              {visibleLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`thrisus-admin-nav-link${
                      isCurrent(item.href)
                        ? " thrisus-admin-nav-link--active"
                        : ""
                    }`}
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="thrisus-admin-sidebar__foot">
            <Link href="/" className="thrisus-admin-nav-link">
              View Storefront
            </Link>
          </div>
        </aside>

        <main
          id="admin-main-content"
          className="thrisus-admin-main"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
