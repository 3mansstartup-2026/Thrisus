"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useLanguage } from "@/components/layout/LanguageContext";
import { useStorefrontPreview } from "@/components/layout/StorefrontShell";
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
 * Persistent thumb-reachable mobile bottom navigation bar (hidden at >= 768px)
 * featuring a pure in-bar CSS translate3d concave SVG wave cutout, floating
 * Royal Plum + Champagne Gold medallion, pointer/touch drag scrubbing,
 * and touch-start route pre-warming for discovery routes.
 */
export function MobileBottomNav({
  isSearchOpen,
  onOpenSearch,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const { startRouteNavigation } = useStorefrontPreview();
  const routeKey = `${pathname}|${isSearchOpen ? "1" : "0"}`;
  const [optimisticSelection, setOptimisticSelection] = useState<{
    index: number;
    routeKey: string;
  } | null>(null);
  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const barRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const isCurrent = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isAccountOrAuth =
    isCurrent("/account") || pathname === "/auth" || pathname.startsWith("/auth/");
  const isSearchRoute = isSearchOpen || isCurrent("/search");

  let routeActiveIndex = -1;
  if (isSearchRoute) routeActiveIndex = 2;
  else if (isCurrent("/")) routeActiveIndex = 0;
  else if (isCurrent("/collections")) routeActiveIndex = 1;
  else if (isCurrent("/wishlist")) routeActiveIndex = 3;
  else if (isAccountOrAuth) routeActiveIndex = 4;

  const optimisticIndex =
    optimisticSelection?.routeKey === routeKey ? optimisticSelection.index : null;
  const baseEffectiveIndex = optimisticIndex ?? routeActiveIndex;
  const activeIndex =
    dragProgress !== null ? Math.round(dragProgress) : baseEffectiveIndex;
  const notchPosition = dragProgress !== null ? dragProgress : baseEffectiveIndex;
  const hasNotch = notchPosition >= 0;

  const prewarmRoute = (href: string) => {
    if (href !== pathname) {
      router.prefetch(href);
    }
  };

  const activateTab = (index: number, targetHref?: string) => {
    setOptimisticSelection({ index, routeKey });
    if (targetHref) {
      startRouteNavigation(targetHref);
    }
  };

  const navigateToIndex = (index: number) => {
    switch (index) {
      case 0:
        activateTab(0, "/");
        if (pathname !== "/") router.push("/");
        break;
      case 1:
        activateTab(1, "/collections");
        if (pathname !== "/collections") router.push("/collections");
        break;
      case 2:
        activateTab(2);
        onOpenSearch();
        break;
      case 3:
        activateTab(3, "/wishlist");
        if (pathname !== "/wishlist") router.push("/wishlist");
        break;
      case 4:
        activateTab(4, "/account");
        if (pathname !== "/account") router.push("/account");
        break;
    }
  };

  const computeDragProgress = (clientX: number) => {
    const bar = barRef.current;
    if (!bar) return null;
    const rect = bar.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const raw = ((clientX - rect.left) / rect.width) * 5 - 0.5;
    return Math.max(0, Math.min(4, raw));
  };

  const handleBarPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
    };
  };

  const handleBarPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const dx = Math.abs(event.clientX - drag.startX);
    const dy = Math.abs(event.clientY - drag.startY);

    if (!drag.active) {
      if (dx > 6 && dx >= dy) {
        drag.active = true;
        setIsDragging(true);
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture failures on synthetic events
        }
      } else {
        return;
      }
    }

    const nextProgress = computeDragProgress(event.clientX);
    if (nextProgress !== null) {
      setDragProgress(nextProgress);
    }
  };

  const finishDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    cancelled = false
  ) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const wasDragging = drag.active;
    const finalProgress = computeDragProgress(event.clientX) ?? dragProgress;
    dragStateRef.current = null;

    if (wasDragging) {
      setIsDragging(false);
      setDragProgress(null);
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);

      if (!cancelled && finalProgress !== null) {
        const snapped = Math.max(0, Math.min(4, Math.round(finalProgress)));
        navigateToIndex(snapped);
      }
    }
  };

  return (
    <nav
      className={`thrisus-bottom-nav${
        hasNotch ? " thrisus-bottom-nav--has-active" : ""
      }`}
      aria-label="Mobile storefront navigation"
      data-testid="mobile-bottom-nav"
      data-dragging={isDragging ? "true" : undefined}
      style={
        hasNotch
          ? ({ "--thrisus-bottom-idx": notchPosition } as CSSProperties)
          : undefined
      }
    >
      <div
        ref={barRef}
        className="thrisus-bottom-nav__bar"
        onPointerDown={handleBarPointerDown}
        onPointerMove={handleBarPointerMove}
        onPointerUp={(e) => finishDrag(e, false)}
        onPointerCancel={(e) => finishDrag(e, true)}
      >
        <div className="thrisus-bottom-nav__notch-track" aria-hidden="true">
          {hasNotch ? (
            <div className="thrisus-bottom-nav__notch-slider">
              <span className="thrisus-bottom-nav__wing" />
              <svg
                className="thrisus-bottom-nav__notch-svg"
                viewBox="0 0 160 74"
                preserveAspectRatio="none"
              >
                <path
                  d="M 0 1 L 20 1 C 42 1, 48 35, 80 35 C 112 35, 118 1, 140 1 L 160 1 L 160 74 L 0 74 Z"
                  fill="#fdf9f2"
                />
                <path
                  d="M 0 1 L 20 1 C 42 1, 48 35, 80 35 C 112 35, 118 1, 140 1 L 160 1"
                  fill="none"
                  stroke="rgba(230, 226, 219, 0.92)"
                  strokeWidth="1.25"
                />
              </svg>
              <span className="thrisus-bottom-nav__wing" />
            </div>
          ) : (
            <div className="thrisus-bottom-nav__flat-surface" />
          )}
        </div>

        <ul className="thrisus-bottom-nav__list">
          <li className="thrisus-bottom-nav__item">
            <Link
              href="/"
              prefetch={true}
              className="thrisus-bottom-nav__action"
              aria-current={isCurrent("/") ? "page" : undefined}
              data-active={activeIndex === 0 ? "true" : undefined}
              onPointerDown={() => prewarmRoute("/")}
              onTouchStart={() => prewarmRoute("/")}
              onClick={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                  return;
                }
                activateTab(0, "/");
              }}
            >
              <span className="thrisus-bottom-nav__icon-wrap" aria-hidden="true">
                <HomeIcon />
              </span>
              <span className="thrisus-bottom-nav__label">{t.nav.home}</span>
            </Link>
          </li>

          <li className="thrisus-bottom-nav__item">
            <Link
              href="/collections"
              prefetch={true}
              className="thrisus-bottom-nav__action"
              aria-current={isCurrent("/collections") ? "page" : undefined}
              data-active={activeIndex === 1 ? "true" : undefined}
              onPointerDown={() => prewarmRoute("/collections")}
              onTouchStart={() => prewarmRoute("/collections")}
              onClick={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                  return;
                }
                activateTab(1, "/collections");
              }}
            >
              <span className="thrisus-bottom-nav__icon-wrap" aria-hidden="true">
                <GridIcon />
              </span>
              <span className="thrisus-bottom-nav__label">{t.nav.shop}</span>
            </Link>
          </li>

          <li className="thrisus-bottom-nav__item">
            <button
              type="button"
              className="thrisus-bottom-nav__action"
              aria-label="Search jewelry catalog"
              aria-expanded={isSearchOpen}
              aria-current={isCurrent("/search") ? "page" : undefined}
              aria-controls="thrisus-search-drawer"
              onClick={() => {
                if (suppressClickRef.current) return;
                activateTab(2);
                onOpenSearch();
              }}
              data-testid="bottom-nav-search"
              data-active={activeIndex === 2 ? "true" : undefined}
            >
              <span className="thrisus-bottom-nav__icon-wrap" aria-hidden="true">
                <SearchIcon />
              </span>
              <span className="thrisus-bottom-nav__label">{t.nav.search}</span>
            </button>
          </li>

          <li className="thrisus-bottom-nav__item">
            <Link
              href="/wishlist"
              prefetch={false}
              className="thrisus-bottom-nav__action"
              aria-current={isCurrent("/wishlist") ? "page" : undefined}
              data-active={activeIndex === 3 ? "true" : undefined}
              onClick={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                  return;
                }
                activateTab(3, "/wishlist");
              }}
            >
              <span className="thrisus-bottom-nav__icon-wrap" aria-hidden="true">
                <HeartIcon />
              </span>
              <span className="thrisus-bottom-nav__label">{t.nav.wishlist}</span>
            </Link>
          </li>

          <li className="thrisus-bottom-nav__item">
            <Link
              href="/account"
              prefetch={false}
              className="thrisus-bottom-nav__action"
              aria-current={isAccountOrAuth ? "page" : undefined}
              data-active={activeIndex === 4 ? "true" : undefined}
              onClick={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                  return;
                }
                activateTab(4, "/account");
              }}
            >
              <span className="thrisus-bottom-nav__icon-wrap" aria-hidden="true">
                <UserIcon />
              </span>
              <span className="thrisus-bottom-nav__label">{t.nav.account}</span>
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
}
