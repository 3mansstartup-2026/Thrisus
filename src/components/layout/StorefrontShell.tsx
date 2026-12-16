"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { CartDrawer } from "@/components/layout/CartDrawer";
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

interface StorefrontShellConfig {
  fullBleed?: boolean;
  bagCount?: number;
  wishlistCount?: number;
}

interface StorefrontShellContextValue {
  hasOuterShell: boolean;
  syncShellConfig: (config: StorefrontShellConfig) => void;
}

const StorefrontShellContext = createContext<StorefrontShellContextValue>({
  hasOuterShell: false,
  syncShellConfig: () => {},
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
  announcementMessage?: string;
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

function PersistentStorefrontChrome({
  children,
  bagCount = 0,
  wishlistCount = 0,
  fullBleed = false,
  announcementMessage,
}: StorefrontShellProps) {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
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
    setIsCartOpen(true);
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

  const isCheckoutRoute = pathname === "/checkout" || pathname.startsWith("/checkout/");

  return (
    <StorefrontPreviewContext.Provider
      value={{ addPreviewItem, startRouteNavigation }}
    >
      <div className={isCheckoutRoute ? "thrisus-shell thrisus-shell--checkout" : "thrisus-shell"}>
        <div
          className={`thrisus-route-progress${
            isRoutePending ? " thrisus-route-progress--active" : ""
          }`}
          aria-hidden="true"
        />

        <a href="#main-content" className="thrisus-skip-link">
          Skip to main content
        </a>

        <AnnouncementBar message={announcementMessage} />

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

        {!isCheckoutRoute ? (
          <MobileBottomNav
            isSearchOpen={isSearchOpen}
            onOpenSearch={handleOpenSearch}
          />
        ) : null}

        <MobileNavDrawer open={isMenuOpen} onClose={handleCloseMenu} />
        <SearchDrawer open={isSearchOpen} onClose={handleCloseSearch} />
        <CartDrawer
          open={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          onBagCountChange={(qty) => {
            setSyncedBagCount(qty);
            setPreviewBagCount(0);
          }}
        />
      </div>
    </StorefrontPreviewContext.Provider>
  );
}

/**
 * Root-mounted persistent storefront shell so Header and MobileBottomNav stay
 * mounted across client route transitions, bypassing `/admin` and `/products/*`.
 */
export function StorefrontRootShell({
  children,
  announcementMessage,
}: {
  children: ReactNode;
  announcementMessage?: string;
}) {
  const pathname = usePathname();
  const [config, setConfig] = useState<StorefrontShellConfig>({});

  const syncShellConfig = useCallback((next: StorefrontShellConfig) => {
    setConfig((prev) => {
      if (
        prev.fullBleed === next.fullBleed &&
        prev.bagCount === next.bagCount &&
        prev.wishlistCount === next.wishlistCount
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const contextValue = useMemo<StorefrontShellContextValue>(
    () => ({ hasOuterShell: true, syncShellConfig }),
    [syncShellConfig]
  );

  const bypassShell =
    pathname.startsWith("/admin") || pathname.startsWith("/products/");

  if (bypassShell) {
    return (
      <StorefrontShellContext.Provider value={contextValue}>
        {children}
      </StorefrontShellContext.Provider>
    );
  }

  const resolvedFullBleed = config.fullBleed ?? pathname === "/";

  return (
    <StorefrontShellContext.Provider value={contextValue}>
      <PersistentStorefrontChrome
        fullBleed={resolvedFullBleed}
        bagCount={config.bagCount ?? 0}
        wishlistCount={config.wishlistCount ?? 0}
        announcementMessage={announcementMessage}
      >
        {children}
      </PersistentStorefrontChrome>
    </StorefrontShellContext.Provider>
  );
}

/**
 * Page-level storefront wrapper: when mounted inside `StorefrontRootShell`,
 * syncs layout props (`fullBleed`, `bagCount`, `wishlistCount`) without
 * rendering duplicate chrome; otherwise renders the full shell standalone.
 */
export function StorefrontShell({
  children,
  bagCount = 0,
  wishlistCount = 0,
  fullBleed = false,
}: StorefrontShellProps) {
  const { hasOuterShell, syncShellConfig } = useContext(StorefrontShellContext);

  useEffect(() => {
    if (!hasOuterShell) return;
    syncShellConfig({ fullBleed, bagCount, wishlistCount });
  }, [hasOuterShell, syncShellConfig, fullBleed, bagCount, wishlistCount]);

  if (hasOuterShell) {
    return <>{children}</>;
  }

  return (
    <PersistentStorefrontChrome
      bagCount={bagCount}
      wishlistCount={wishlistCount}
      fullBleed={fullBleed}
    >
      {children}
    </PersistentStorefrontChrome>
  );
}
