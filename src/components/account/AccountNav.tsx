"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ACCOUNT_LINKS = [
  { href: "/account", label: "Profile" },
  { href: "/account/addresses", label: "Address Book" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/account/orders", label: "Order History" },
] as const;

export function AccountNav() {
  const pathname = usePathname();

  return (
    <nav className="thrisus-account-nav" aria-label="Account sections">
      <ul className="thrisus-account-nav__list">
        {ACCOUNT_LINKS.map((item) => {
          const isCurrent = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`thrisus-account-nav__link${
                  isCurrent ? " thrisus-account-nav__link--active" : ""
                }`}
                aria-current={isCurrent ? "page" : undefined}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
