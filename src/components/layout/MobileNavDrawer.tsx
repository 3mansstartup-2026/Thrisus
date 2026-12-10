"use client";

import Link from "next/link";
import { useRef } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { ChevronRightIcon, CloseIcon } from "@/components/ui/icons";
import {
  DRAWER_CUSTOMER_LINKS,
  DRAWER_DISCOVERY_LINKS,
  FOOTER_CARE_LINKS,
} from "@/components/layout/navigation-data";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";

export interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Accessible slide-over mobile navigation drawer with keyboard focus management
 * (`Escape` close + `Tab` containment) exposing only public storefront routes.
 */
export function MobileNavDrawer({ open, onClose }: MobileNavDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useDialogFocusTrap(open, drawerRef, closeButtonRef, onClose);

  if (!open) {
    return null;
  }

  return (
    <>
      <div
        className="thrisus-backdrop"
        aria-hidden="true"
        onClick={onClose}
        data-testid="mobile-nav-backdrop"
      />
      <div
        ref={drawerRef}
        id="thrisus-mobile-nav-drawer"
        className="thrisus-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-nav-title"
        data-testid="mobile-nav-drawer"
      >
        <div className="thrisus-nav-drawer__header">
          <div>
            <h2 id="mobile-nav-title" className="thrisus-nav-drawer__title">
              THRISUS
            </h2>
            <span className="thrisus-brand-submark">Royal Adornments</span>
          </div>
          <IconButton
            ref={closeButtonRef}
            aria-label="Close navigation menu"
            onClick={onClose}
            data-testid="mobile-nav-close"
          >
            <CloseIcon />
          </IconButton>
        </div>

        <nav className="thrisus-nav-drawer__body" aria-label="Mobile menu navigation">
          <div>
            <p className="thrisus-nav-drawer__group-title">Collections</p>
            <ul className="thrisus-nav-drawer__list">
              {DRAWER_DISCOVERY_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="thrisus-nav-drawer__link"
                    onClick={onClose}
                  >
                    <span>{item.label}</span>
                    <ChevronRightIcon />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="thrisus-nav-drawer__group-title">Your Storefront</p>
            <ul className="thrisus-nav-drawer__list">
              {DRAWER_CUSTOMER_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="thrisus-nav-drawer__link"
                    onClick={onClose}
                  >
                    <span>{item.label}</span>
                    <ChevronRightIcon />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="thrisus-nav-drawer__group-title">Care &amp; Policies</p>
            <ul className="thrisus-nav-drawer__list">
              {FOOTER_CARE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="thrisus-nav-drawer__link"
                    onClick={onClose}
                  >
                    <span>{item.label}</span>
                    <ChevronRightIcon />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>
    </>
  );
}
