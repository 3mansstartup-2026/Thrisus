"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
  addPreviewItem: (productTitle: string, productId?: string) => void;
  startRouteNavigation: (targetHref?: string) => void;
}

const StorefrontPreviewContext = createContext<StorefrontPreviewContextValue>({
  addPreviewItem: () => {},
  startRouteNavigation: () => {},
});

/**
 * Provides optimistic bag feedback and instant route-transition progress hooks
 * to storefront shell and child cards.
 */
export function useStorefrontPreview(): StorefrontPreviewContextValue {
  return useContext(StorefrontPreviewContext);
}

export interface StorefrontShellProps {
  children: ReactNode;
  bagCount?: number;
  wishlistCount?: number;
  fullBleed?: boolean;
}

function buildQuickAddKey(): string {
  return `quick-${globalThis.crypto.randomUUID()}`;
}

async function readCartTotalQuantity(res: Response): Promise<number | null> {
  if (!res.ok) return null;
  const payload = (await res.json()) as {
    ok?: boolean;
    cart?: { totalQuantity?: number };
  } | null;
  return payload?.ok && typeof payload.cart?.totalQuantity === "number"
    ? payload.cart.totalQuantity
    : null;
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
  fullBleed = false,
}: StorefrontShellProps) {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [navPendingPath, setNavPendingPath] = useState<string | null>(null);
  const [syncedBagCount, setSyncedBagCount] = useState<number | null>(null);
  const [previewBagCount, setPreviewBagCount] = useState(0);
  const [liveNotice, setLiveNotice] = useState("");
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ totalQuantity?: number }>).detail;
      if (typeof detail?.totalQuantity === "number") {
        setSyncedBagCount(detail.totalQuantity);
        setPreviewBagCount(0);
      }
    };
    window.addEventListener("thrisus:cart-updated", onCartUpdated);

    if (bagCount === 0) {
      fetch("/api/cart", { cache: "no-store" })
        .then(readCartTotalQuantity)
        .then((totalQuantity) => {
          if (totalQuantity !== null && totalQuantity > 0) {
            setSyncedBagCount((prev) => prev ?? totalQuantity);
          }
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener("thrisus:cart-updated", onCartUpdated);
    };
  }, [bagCount]);

  const startRouteNavigation = useCallback(
    (targetHref?: string) => {
      if (targetHref && targetHref === pathname) {
        return;
      }
      setNavPendingPath(pathname);
    },
    [pathname]
  );

  const isRoutePending = navPendingPath !== null && navPendingPath === pathname;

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

  const addPreviewItem = useCallback((productTitle: string, productId?: string) => {
    setPreviewBagCount((prev) => prev + 1);
    setLiveNotice(`${productTitle} added to bag.`);
    if (productId) {
      fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          quantity: 1,
          idempotencyKey: buildQuickAddKey(),
        }),
      })
        .then(readCartTotalQuantity)
        .then((totalQuantity) => {
          if (totalQuantity !== null) {
            setSyncedBagCount(totalQuantity);
            setPreviewBagCount((prev) => Math.max(0, prev - 1));
          }
        })
        .catch(() => {});
    }
  }, []);

  const displayedBagCount = (syncedBagCount ?? bagCount) + previewBagCount;

  return (
    <StorefrontPreviewContext.Provider
      value={{ addPreviewItem, startRouteNavigation }}
    >
      <div className="thrisus-shell">
        <div
          className={`thrisus-route-progress${
            isRoutePending ? " thrisus-route-progress--active" : ""
          }`}
          aria-hidden="true"
        />

        <a href="#main-content" className="thrisus-skip-link">
          Skip to main content
        </a>

        <AnnouncementBar />

        <Header
          isMenuOpen={isMenuOpen}
          isSearchOpen={isSearchOpen}
          onOpenMenu={handleOpenMenu}
          onOpenSearch={handleOpenSearch}
          bagCount={displayedBagCount}
          wishlistCount={wishlistCount}
        />

        <div className="thrisus-sr-only" aria-live="polite" role="status">
          {liveNotice}
        </div>

        <main
          id="main-content"
          className={fullBleed ? "thrisus-main thrisus-main--bleed" : "thrisus-main"}
          tabIndex={-1}
        >
          {fullBleed ? children : <Container>{children}</Container>}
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
