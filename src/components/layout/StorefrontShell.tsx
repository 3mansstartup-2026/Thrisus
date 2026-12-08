"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileNavDrawer } from "@/components/layout/MobileNavDrawer";
import { SearchDrawer } from "@/components/layout/SearchDrawer";
import { Container } from "@/components/ui/Container";

interface StorefrontPreviewContextValue {
  addPreviewItem: (productTitle: string) => void;
}

const StorefrontPreviewContext = createContext<StorefrontPreviewContextValue>({
  addPreviewItem: () => {},
});

/**
 * Provides local UI-only quick-add preview feedback to child storefront cards
 * without mutating server cart state.
 */
export function useStorefrontPreview(): StorefrontPreviewContextValue {
  return useContext(StorefrontPreviewContext);
}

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
  const [previewBagCount, setPreviewBagCount] = useState(0);
  const [liveNotice, setLiveNotice] = useState("");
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

  const addPreviewItem = useCallback((productTitle: string) => {
    setPreviewBagCount((prev) => prev + 1);
    setLiveNotice(`${productTitle} added to bag preview.`);
  }, []);

  return (
    <StorefrontPreviewContext.Provider value={{ addPreviewItem }}>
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
          bagCount={bagCount + previewBagCount}
          wishlistCount={wishlistCount}
        />

        <div className="thrisus-sr-only" aria-live="polite" role="status">
          {liveNotice}
        </div>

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
    </StorefrontPreviewContext.Provider>
  );
}
