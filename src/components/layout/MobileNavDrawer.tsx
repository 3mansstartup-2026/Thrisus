"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStorefrontPreview } from "@/components/layout/StorefrontShell";
import { IconButton } from "@/components/ui/IconButton";
import {
  BagIcon,
  BangleIcon,
  ChevronLeftIcon,
  CrownCrestIcon,
  EarringsIcon,
  GemIcon,
  GridIcon,
  HeartIcon,
  HomeIcon,
  ShieldCheckIcon,
  SparkleIcon,
  UserIcon,
} from "@/components/ui/icons";
import {
  DRAWER_CUSTOMER_LINKS,
  DRAWER_DISCOVERY_LINKS,
} from "@/components/layout/navigation-data";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";

export interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
}

function getDrawerIcon(href: string): ReactNode {
  switch (href) {
    case "/":
      return <HomeIcon width={17} height={17} />;
    case "/collections":
      return <GridIcon width={17} height={17} />;
    case "/collections/new-arrivals":
      return <SparkleIcon width={17} height={17} />;
    case "/collections/bridal":
      return <CrownCrestIcon width={17} height={17} />;
    case "/collections/necklaces":
      return <GemIcon width={17} height={17} />;
    case "/collections/earrings":
      return <EarringsIcon width={17} height={17} />;
    case "/collections/bangles":
      return <BangleIcon width={17} height={17} />;
    case "/wishlist":
      return <HeartIcon width={17} height={17} />;
    case "/cart":
      return <BagIcon width={17} height={17} />;
    case "/account":
      return <UserIcon width={17} height={17} />;
    default:
      return <ShieldCheckIcon width={17} height={17} />;
  }
}

/**
 * Slim curved-cutout Deep Royal Velvet Plum side navigation drawer kept mounted
 * for smooth 320ms slide-in/out transitions, hidden scrollbars, circular Champagne Gold
 * icon medallions, and 140ms optimistic Royal Ivory concave-fillet active tab.
 */
export function MobileNavDrawer({ open, onClose }: MobileNavDrawerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { startRouteNavigation } = useStorefrontPreview();
  const drawerKey = `${pathname}|${open ? "1" : "0"}`;
  const [optimisticNav, setOptimisticNav] = useState<{
    href: string;
    drawerKey: string;
  } | null>(null);
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [scrubHref, setScrubHref] = useState<string | null>(null);
  const [swipeOffset, setSwipeOffset] = useState<number>(0);
  const [isSwiping, setIsSwiping] = useState(false);

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sectionsRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const closeTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    mode: "idle" | "swipe-close" | "scrub";
  } | null>(null);

  useDialogFocusTrap(open, drawerRef, closeButtonRef, onClose);

  const discoverLinks = useMemo(
    () =>
      DRAWER_DISCOVERY_LINKS.filter(
        (item) => item.href !== "/collections/bangles"
      ),
    []
  );

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const activeOptimisticHref =
    optimisticNav?.drawerKey === drawerKey ? optimisticNav.href : null;

  const isRouteMatch = (href: string) => {
    if (href === "/" || href === "/collections") {
      return pathname === href;
    }
    if (href === "/account") {
      return (
        pathname === "/account" ||
        pathname.startsWith("/account/") ||
        pathname === "/auth" ||
        pathname.startsWith("/auth/")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isRowActive = (href: string) => {
    if (activeOptimisticHref !== null) {
      return activeOptimisticHref === href;
    }
    return isRouteMatch(href);
  };

  const allDrawerLinks = useMemo(
    () => [...discoverLinks, ...DRAWER_CUSTOMER_LINKS],
    [discoverLinks]
  );

  const activeHref = useMemo(() => {
    if (activeOptimisticHref !== null) return activeOptimisticHref;
    const found = allDrawerLinks.find((item) => isRouteMatch(item.href));
    return found?.href ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOptimisticHref, allDrawerLinks, pathname]);

  const indicatorHref = scrubHref ?? hoveredHref ?? activeHref;

  useLayoutEffect(() => {
    const pill = pillRef.current;
    const container = sectionsRef.current;
    const row = indicatorHref ? rowRefs.current[indicatorHref] : null;
    if (!pill) return;

    if (!open || !container || !row) {
      pill.style.opacity = "0";
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    if (rowRect.height > 0) {
      pill.style.opacity = "1";
      pill.style.transform = `translateY(${rowRect.top - containerRect.top}px)`;
      pill.style.height = `${rowRect.height}px`;
    } else {
      pill.style.opacity = "0";
    }
  }, [open, indicatorHref]);

  const handleLinkClick = (href: string) => {
    setOptimisticNav({ href, drawerKey });
    setHoveredHref(null);
    setScrubHref(null);
    startRouteNavigation(href);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 140);
  };

  const hitTestRowHref = (clientY: number): string | null => {
    for (const item of allDrawerLinks) {
      const row = rowRefs.current[item.href];
      if (!row) continue;
      const rect = row.getBoundingClientRect();
      if (clientY >= rect.top && clientY <= rect.bottom) {
        return item.href;
      }
    }
    return null;
  };

  const handleDrawerPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!open || (event.button !== 0 && event.pointerType === "mouse")) return;
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      mode: "idle",
    };
  };

  const handleDrawerPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (gesture.mode === "idle") {
      if (absX > 6 && absX >= absY && deltaX < 0) {
        gesture.mode = "swipe-close";
        setIsSwiping(true);
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture errors
        }
      } else if (absY > 6 && absY > absX) {
        gesture.mode = "scrub";
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture errors
        }
      } else {
        return;
      }
    }

    if (gesture.mode === "swipe-close") {
      setSwipeOffset(Math.min(0, Math.max(-264, deltaX)));
    } else if (gesture.mode === "scrub") {
      const hit = hitTestRowHref(event.clientY);
      if (hit) {
        setScrubHref(hit);
      }
    }
  };

  const handleDrawerPointerEnd = (
    event: ReactPointerEvent<HTMLDivElement>,
    cancelled = false
  ) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const mode = gesture.mode;
    gestureRef.current = null;

    if (mode === "swipe-close") {
      const shouldClose = !cancelled && swipeOffset < -64;
      setIsSwiping(false);
      setSwipeOffset(0);
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
      if (shouldClose) {
        onClose();
      }
    } else if (mode === "scrub") {
      const targetHref = scrubHref;
      setScrubHref(null);
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
      if (!cancelled && targetHref) {
        handleLinkClick(targetHref);
        if (pathname !== targetHref) {
          router.push(targetHref);
        }
      }
    }
  };

  const renderSectionLinks = (
    items: readonly { label: string; href: string }[],
    shouldPrefetch = true
  ) =>
    items.map((item) => {
      const active = isRowActive(item.href);
      const isCutout = indicatorHref === item.href;
      return (
        <li
          key={item.href}
          ref={(el) => {
            rowRefs.current[item.href] = el;
          }}
          className="thrisus-nav-drawer__item"
        >
          <Link
            href={item.href}
            prefetch={shouldPrefetch}
            className={`thrisus-nav-drawer__link${
              isCutout ? " thrisus-nav-drawer__link--cutout" : ""
            }${active ? " thrisus-nav-drawer__link--active" : ""}`}
            aria-current={active ? "page" : undefined}
            onPointerDown={() => {
              if (shouldPrefetch && item.href !== pathname) {
                router.prefetch(item.href);
              }
            }}
            onTouchStart={() => {
              if (shouldPrefetch && item.href !== pathname) {
                router.prefetch(item.href);
              }
            }}
            onPointerEnter={() => setHoveredHref(item.href)}
            onPointerLeave={() =>
              setHoveredHref((prev) => (prev === item.href ? null : prev))
            }
            onClick={(e) => {
              if (suppressClickRef.current) {
                e.preventDefault();
                return;
              }
              handleLinkClick(item.href);
            }}
          >
            <span className="thrisus-nav-drawer__icon-disc" aria-hidden="true">
              {getDrawerIcon(item.href)}
            </span>
            <span className="thrisus-nav-drawer__label">{item.label}</span>
          </Link>
        </li>
      );
    });

  const drawerStyle: CSSProperties | undefined =
    isSwiping && swipeOffset < 0
      ? {
          transform: `translateX(${swipeOffset}px)`,
          transition: "none",
        }
      : undefined;

  return (
    <>
      <div
        className="thrisus-backdrop thrisus-backdrop--drawer"
        data-open={open ? "true" : "false"}
        aria-hidden="true"
        onClick={onClose}
        data-testid="mobile-nav-backdrop"
      />
      <div
        ref={drawerRef}
        id="thrisus-mobile-nav-drawer"
        className="thrisus-nav-drawer"
        data-open={open ? "true" : "false"}
        role="dialog"
        aria-modal={open ? "true" : undefined}
        aria-hidden={!open}
        inert={!open ? true : undefined}
        aria-labelledby="mobile-nav-title"
        data-testid="mobile-nav-drawer"
        style={drawerStyle}
        onPointerDown={handleDrawerPointerDown}
        onPointerMove={handleDrawerPointerMove}
        onPointerUp={(e) => handleDrawerPointerEnd(e, false)}
        onPointerCancel={(e) => handleDrawerPointerEnd(e, true)}
      >
        <div className="thrisus-nav-drawer__header">
          <div className="thrisus-nav-drawer__brand">
            <BrandLogo variant="full" surface="dark" />
            <h2 id="mobile-nav-title" className="thrisus-sr-only">
              THRISHU’S ORNAMENTS Navigation
            </h2>
          </div>

          <IconButton
            ref={closeButtonRef}
            aria-label="Close navigation menu"
            className="thrisus-nav-drawer__close"
            onClick={onClose}
            data-testid="mobile-nav-close"
          >
            <ChevronLeftIcon width={18} height={18} />
          </IconButton>
        </div>

        <div
          role="navigation"
          className="thrisus-nav-drawer__body"
          aria-label="Mobile menu navigation"
        >
          <div ref={sectionsRef} className="thrisus-nav-drawer__sections">
            <div
              ref={pillRef}
              className="thrisus-nav-drawer__liquid-pill"
              aria-hidden="true"
              style={{ opacity: 0 }}
            >
              <svg
                className="thrisus-nav-drawer__fillet thrisus-nav-drawer__fillet--top"
                viewBox="0 0 20 20"
                width="20"
                height="20"
                aria-hidden="true"
              >
                <path d="M 20 0 A 20 20 0 0 1 0 20 L 20 20 Z" fill="#fdf9f2" />
              </svg>
              <svg
                className="thrisus-nav-drawer__fillet thrisus-nav-drawer__fillet--bottom"
                viewBox="0 0 20 20"
                width="20"
                height="20"
                aria-hidden="true"
              >
                <path d="M 0 0 A 20 20 0 0 1 20 20 L 20 0 Z" fill="#fdf9f2" />
              </svg>
            </div>

            <div className="thrisus-nav-drawer__section">
              <p className="thrisus-nav-drawer__group-title">Discover</p>
              <ul className="thrisus-nav-drawer__list">
                {renderSectionLinks(discoverLinks)}
              </ul>
            </div>

            <div className="thrisus-nav-drawer__section">
              <p className="thrisus-nav-drawer__group-title">My Thrishu’s</p>
              <ul className="thrisus-nav-drawer__list">
                {renderSectionLinks(DRAWER_CUSTOMER_LINKS, false)}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
