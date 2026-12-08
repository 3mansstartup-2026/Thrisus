"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileNavDrawer } from "@/components/layout/MobileNavDrawer";
import { SearchDrawer } from "@/components/layout/SearchDrawer";
import { Container } from "@/components/ui/Container";

export interface StorefrontShellProps {
  children: ReactNode;
  bagCount?: number;
  wishlistCount?: number;
}

/**
 * Shared public storefront layout shell integrating AnnouncementBar, sticky Header,
 * accessible MobileNavDrawer & SearchDrawer, semantic `<main>`, Footer, and
 * MobileBottomNav while preserving Server Component children.
 */
export function StorefrontShell({
  children,
  bagCount = 0,
  wishlistCount = 0,
}: StorefrontShellProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const captureFocusTrigger = () => {
    if (document.activeElement instanceof HTMLElement) {
      returnFocusRef.current = document.activeElement;
    }
  };

  const restoreFocus = useCallback(() => {
    const trigger = returnFocusRef.current;
    returnFocusRef.current = null;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  const handleOpenMenu = () => {
    captureFocusTrigger();
    setIsSearchOpen(false);
    setIsMenuOpen(true);
  };

  const handleCloseMenu = useCallback(() => {
    setIsMenuOpen(false);
    restoreFocus();
  }, [restoreFocus]);

  const handleOpenSearch = () => {
    captureFocusTrigger();
    setIsMenuOpen(false);
    setIsSearchOpen(true);
  };

  const handleCloseSearch = useCallback(() => {
    setIsSearchOpen(false);
    restoreFocus();
  }, [restoreFocus]);

  return (
    <div className="thrisus-shell">
      <a href="#main-content" className="thrisus-skip-link">
        Skip to main content
      </a>

      <AnnouncementBar />

      <Header
        isMenuOpen={isMenuOpen}
        isSearchOpen={isSearchOpen}
        onOpenMenu={handleOpenMenu}
        onOpenSearch={handleOpenSearch}
        bagCount={bagCount}
        wishlistCount={wishlistCount}
      />

      <main id="main-content" className="thrisus-main" tabIndex={-1}>
        <Container>{children}</Container>
      </main>

      <Footer />

      <MobileBottomNav
        isSearchOpen={isSearchOpen}
        onOpenSearch={handleOpenSearch}
      />

      <MobileNavDrawer open={isMenuOpen} onClose={handleCloseMenu} />
      <SearchDrawer open={isSearchOpen} onClose={handleCloseSearch} />
    </div>
  );
}
