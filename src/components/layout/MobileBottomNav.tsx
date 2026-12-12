"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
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

const NAV_TAB_STORAGE_KEY = "thrisus:nav-tab-idx";

function buildWavePaths(pos: number): { fill: string; stroke: string } {
  const clamped = Math.max(0, Math.min(4, pos));
  const cx = (clamped + 0.5) * (390 / 5);
  const left = cx - 42;
  const right = cx + 42;
  const cLeft = cx - 22;
  const cRight = cx + 22;
  const topY = 1;
  const bottomY = 35;

  const curve = `M -20 ${topY} L ${left.toFixed(2)} ${topY} C ${cLeft.toFixed(2)} ${topY}, ${cLeft.toFixed(2)} ${bottomY}, ${cx.toFixed(2)} ${bottomY} C ${cRight.toFixed(2)} ${bottomY}, ${cRight.toFixed(2)} ${topY}, ${right.toFixed(2)} ${topY} L 410 ${topY}`;
  return {
    fill: `${curve} L 410 74 L -20 74 Z`,
    stroke: curve,
  };
}

export interface MobileBottomNavProps {
  isSearchOpen: boolean;
  onOpenSearch: () => void;
}

/**
 * Thumb-reachable fixed mobile bottom navigation bar (hidden at >= 768px)
 * featuring a 60fps critically-damped spring SVG liquid-wave cradle,
 * pointer/touch drag scrubbing, cross-page sessionStorage glide, and
 * strict single-active medallion exclusivity.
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
  const fillPathRef = useRef<SVGPathElement>(null);
  const strokePathRef = useRef<SVGPathElement>(null);
  const springRef = useRef<{
    pos: number;
    vel: number;
    target: number;
    rafId: number;
    initialized: boolean;
  }>({
    pos: 0,
    vel: 0,
    target: 0,
    rafId: 0,
    initialized: false,
  });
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
  const hasNotch = activeIndex >= 0;

  const applyWavePosition = useCallback((pos: number) => {
    const { fill, stroke } = buildWavePaths(pos);
    fillPathRef.current?.setAttribute("d", fill);
    strokePathRef.current?.setAttribute("d", stroke);
  }, []);

  const animateSpringTo = useCallback(
    (target: number) => {
      const s = springRef.current;
      s.target = target;
      if (s.rafId) {
        window.cancelAnimationFrame(s.rafId);
        s.rafId = 0;
      }

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReduced) {
        s.pos = target;
        s.vel = 0;
        applyWavePosition(target);
        return;
      }

      let lastTime = performance.now();
      const stiffness = 320;
      const damping = 34;

      const step = (now: number) => {
        const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const force = stiffness * (s.target - s.pos) - damping * s.vel;
        s.vel += force * dt;
        s.pos += s.vel * dt;
        applyWavePosition(s.pos);

        if (
          Math.abs(s.target - s.pos) < 0.002 &&
          Math.abs(s.vel) < 0.002
        ) {
          s.pos = s.target;
          s.vel = 0;
          s.rafId = 0;
          applyWavePosition(s.target);
          return;
        }

        s.rafId = window.requestAnimationFrame(step);
      };

      s.rafId = window.requestAnimationFrame(step);
    },
    [applyWavePosition]
  );

  useEffect(() => {
    if (dragProgress !== null) return;
    const target = baseEffectiveIndex;
    if (target < 0) return;

    const s = springRef.current;
    if (!s.initialized) {
      s.initialized = true;
      let startPos = target;
      try {
        const raw = window.sessionStorage.getItem(NAV_TAB_STORAGE_KEY);
        const prev = raw !== null ? Number.parseInt(raw, 10) : Number.NaN;
        if (!Number.isNaN(prev) && prev >= 0 && prev <= 4) {
          startPos = prev;
        }
      } catch {
        // Ignore storage errors
      }
      s.pos = startPos;
      s.vel = 0;
      applyWavePosition(startPos);
      if (startPos !== target) {
        animateSpringTo(target);
      }
    } else if (s.target !== target) {
      animateSpringTo(target);
    }

    try {
      window.sessionStorage.setItem(NAV_TAB_STORAGE_KEY, String(target));
    } catch {
      // Ignore storage errors
    }
  }, [animateSpringTo, applyWavePosition, baseEffectiveIndex, dragProgress]);

  useEffect(() => {
    const s = springRef.current;
    return () => {
      if (s.rafId) {
        window.cancelAnimationFrame(s.rafId);
        s.rafId = 0;
      }
    };
  }, []);

  const activateTab = (index: number, targetHref?: string) => {
    setOptimisticSelection({ index, routeKey });
    try {
      window.sessionStorage.setItem(NAV_TAB_STORAGE_KEY, String(index));
    } catch {
      // Ignore storage errors
    }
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
        if (springRef.current.rafId) {
          window.cancelAnimationFrame(springRef.current.rafId);
          springRef.current.rafId = 0;
        }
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
      springRef.current.pos = nextProgress;
      springRef.current.vel = 0;
      springRef.current.target = nextProgress;
      applyWavePosition(nextProgress);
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
        animateSpringTo(snapped);
        navigateToIndex(snapped);
      } else if (baseEffectiveIndex >= 0) {
        animateSpringTo(baseEffectiveIndex);
      }
    }
  };

  const initialWave = buildWavePaths(hasNotch ? activeIndex : 0);

  return (
    <nav
      className={`thrisus-bottom-nav${
        hasNotch ? " thrisus-bottom-nav--has-active" : ""
      }`}
      aria-label="Mobile storefront navigation"
      data-testid="mobile-bottom-nav"
      data-dragging={isDragging ? "true" : undefined}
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
            <svg
              className="thrisus-bottom-nav__wave-svg"
              viewBox="0 0 390 74"
              preserveAspectRatio="none"
            >
              <path
                ref={fillPathRef}
                d={initialWave.fill}
                fill="#fdf9f2"
              />
              <path
                ref={strokePathRef}
                d={initialWave.stroke}
                fill="none"
                stroke="rgba(230, 226, 219, 0.92)"
                strokeWidth="1.25"
              />
            </svg>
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
