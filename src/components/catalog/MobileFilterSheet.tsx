"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import {
  BADGE_OPTIONS,
  buildCatalogHref,
  COLOR_TONE_OPTIONS,
  OCCASION_OPTIONS,
  PRICE_RANGE_PRESETS,
  type CatalogFilterState,
  type CatalogSortOption,
} from "@/components/catalog/catalog-url";
import { filterPreviewCatalog } from "@/components/catalog/formatters";
import type { PublicCategoryDTO } from "@/lib/catalog/types";

export interface MobileFilterSheetProps {
  basePath: string;
  initialState: CatalogFilterState;
  initialTotal: number;
  categories: readonly PublicCategoryDTO[];
  lockCategory?: boolean;
  defaultSort?: CatalogSortOption;
  isPreviewFallback: boolean;
  onClose: () => void;
  onApply: (nextState: CatalogFilterState) => void;
  onClearAll: () => void;
}

/**
 * Accessible slide-up bottom filter drawer (~70vh on mobile, side drawer on desktop).
 * Mounted only while open so pending state initializes cleanly from URL state.
 */
export function MobileFilterSheet({
  basePath,
  initialState,
  initialTotal,
  categories,
  lockCategory = false,
  defaultSort = "featured",
  isPreviewFallback,
  onClose,
  onApply,
  onClearAll,
}: MobileFilterSheetProps) {
  const [draft, setDraft] = useState<CatalogFilterState>(initialState);
  const [liveCount, setLiveCount] = useState<number | null>(initialTotal);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useDialogFocusTrap(true, sheetRef, closeBtnRef, onClose);

  const previewCount = useMemo(() => {
    if (!isPreviewFallback) {
      return null;
    }
    return filterPreviewCatalog({
      ...draft,
      page: 1,
      pageSize: 12,
    }).pagination.total;
  }, [draft, isPreviewFallback]);

  useEffect(() => {
    if (isPreviewFallback) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const href = buildCatalogHref("/api/catalog", { ...draft, page: 1 }, {
        lockCategory: false,
        defaultSort: "featured",
      });
      const separator = href.includes("?") ? "&" : "?";
      fetch(`${href}${separator}pageSize=1`, { signal: controller.signal })
        .then(async (res) => {
          if (!res.ok) return null;
          const body = (await res.json()) as {
            ok?: boolean;
            pagination?: { total?: number };
          };
          return typeof body.pagination?.total === "number"
            ? body.pagination.total
            : null;
        })
        .then((count) => {
          if (!controller.signal.aborted && count !== null) {
            setLiveCount(count);
          }
        })
        .catch(() => {
          // Keep previous or fallback label on abort/offline
        });
    }, 120);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [draft, isPreviewFallback, basePath, defaultSort]);

  const effectiveCount = isPreviewFallback ? previewCount : liveCount;
  const ctaLabel =
    effectiveCount === null
      ? "Apply Filters"
      : `Show ${effectiveCount} ${effectiveCount === 1 ? "Product" : "Products"}`;

  const selectedPricePresetId =
    PRICE_RANGE_PRESETS.find(
      (p) =>
        p.minPricePaise === draft.minPricePaise &&
        p.maxPricePaise === draft.maxPricePaise
    )?.id ?? "";

  return (
    <>
      <div
        className="thrisus-backdrop"
        aria-hidden="true"
        onClick={onClose}
        data-testid="filter-sheet-backdrop"
      />
      <div
        ref={sheetRef}
        id="thrisus-filter-sheet"
        className="thrisus-filter-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-sheet-title"
        data-testid="mobile-filter-sheet"
      >
        <div className="thrisus-filter-sheet__handle" aria-hidden="true" />

        <div className="thrisus-filter-sheet__header">
          <h2 id="filter-sheet-title" className="thrisus-filter-sheet__title">
            Filter Adornments
          </h2>
          <IconButton
            ref={closeBtnRef}
            aria-label="Close filter drawer"
            onClick={onClose}
            data-testid="filter-sheet-close"
          >
            <CloseIcon />
          </IconButton>
        </div>

        <div className="thrisus-filter-sheet__body">
          {!lockCategory && categories.length > 0 ? (
            <details className="thrisus-filter-accordion" open>
              <summary className="thrisus-filter-accordion__summary">
                <span>Category</span>
              </summary>
              <div className="thrisus-filter-accordion__options">
                <label className="thrisus-filter-option">
                  <input
                    type="radio"
                    name="filter-category"
                    checked={!draft.category}
                    onChange={() =>
                      setDraft((prev) => ({
                        ...prev,
                        category: undefined,
                        page: 1,
                      }))
                    }
                  />
                  <span>All Categories</span>
                </label>
                {categories.map((cat) => (
                  <label key={cat.id} className="thrisus-filter-option">
                    <input
                      type="radio"
                      name="filter-category"
                      checked={draft.category === cat.slug}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          category: cat.slug,
                          page: 1,
                        }))
                      }
                    />
                    <span>{cat.name}</span>
                  </label>
                ))}
              </div>
            </details>
          ) : null}

          <details className="thrisus-filter-accordion" open>
            <summary className="thrisus-filter-accordion__summary">
              <span>Price Range</span>
            </summary>
            <div className="thrisus-filter-accordion__options">
              <label className="thrisus-filter-option">
                <input
                  type="radio"
                  name="filter-price"
                  checked={selectedPricePresetId === ""}
                  onChange={() =>
                    setDraft((prev) => ({
                      ...prev,
                      minPricePaise: undefined,
                      maxPricePaise: undefined,
                      page: 1,
                    }))
                  }
                />
                <span>Any Price</span>
              </label>
              {PRICE_RANGE_PRESETS.map((preset) => (
                <label key={preset.id} className="thrisus-filter-option">
                  <input
                    type="radio"
                    name="filter-price"
                    checked={selectedPricePresetId === preset.id}
                    onChange={() =>
                      setDraft((prev) => ({
                        ...prev,
                        minPricePaise: preset.minPricePaise,
                        maxPricePaise: preset.maxPricePaise,
                        page: 1,
                      }))
                    }
                  />
                  <span>{preset.label}</span>
                </label>
              ))}
            </div>
          </details>

          <details className="thrisus-filter-accordion" open>
            <summary className="thrisus-filter-accordion__summary">
              <span>Occasion</span>
            </summary>
            <div className="thrisus-filter-accordion__options">
              <label className="thrisus-filter-option">
                <input
                  type="radio"
                  name="filter-occasion"
                  checked={!draft.occasion}
                  onChange={() =>
                    setDraft((prev) => ({
                      ...prev,
                      occasion: undefined,
                      page: 1,
                    }))
                  }
                />
                <span>All Occasions</span>
              </label>
              {OCCASION_OPTIONS.map((opt) => (
                <label key={opt.value} className="thrisus-filter-option">
                  <input
                    type="radio"
                    name="filter-occasion"
                    checked={draft.occasion === opt.value}
                    onChange={() =>
                      setDraft((prev) => ({
                        ...prev,
                        occasion: opt.value,
                        page: 1,
                      }))
                    }
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </details>

          <details className="thrisus-filter-accordion">
            <summary className="thrisus-filter-accordion__summary">
              <span>Finish &amp; Color Tone</span>
            </summary>
            <div className="thrisus-filter-accordion__options">
              <label className="thrisus-filter-option">
                <input
                  type="radio"
                  name="filter-color"
                  checked={!draft.color}
                  onChange={() =>
                    setDraft((prev) => ({
                      ...prev,
                      color: undefined,
                      page: 1,
                    }))
                  }
                />
                <span>All Finishes</span>
              </label>
              {COLOR_TONE_OPTIONS.map((tone) => (
                <label key={tone} className="thrisus-filter-option">
                  <input
                    type="radio"
                    name="filter-color"
                    checked={draft.color === tone}
                    onChange={() =>
                      setDraft((prev) => ({
                        ...prev,
                        color: tone,
                        page: 1,
                      }))
                    }
                  />
                  <span>{tone}</span>
                </label>
              ))}
            </div>
          </details>

          <details className="thrisus-filter-accordion">
            <summary className="thrisus-filter-accordion__summary">
              <span>Availability &amp; Edit</span>
            </summary>
            <div className="thrisus-filter-accordion__options">
              <label className="thrisus-filter-option">
                <input
                  type="checkbox"
                  checked={draft.inStock === true}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      inStock: event.target.checked ? true : undefined,
                      page: 1,
                    }))
                  }
                />
                <span>In Stock Only</span>
              </label>

              {BADGE_OPTIONS.map((b) => (
                <label key={b.value} className="thrisus-filter-option">
                  <input
                    type="radio"
                    name="filter-badge"
                    checked={draft.badge === b.value}
                    onChange={() =>
                      setDraft((prev) => ({
                        ...prev,
                        badge: b.value,
                        page: 1,
                      }))
                    }
                  />
                  <span>{b.label}</span>
                </label>
              ))}

              {draft.badge ? (
                <button
                  type="button"
                  className="thrisus-btn thrisus-btn--ghost thrisus-btn--sm"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      badge: undefined,
                      page: 1,
                    }))
                  }
                >
                  Clear Edit Selection
                </button>
              ) : null}
            </div>
          </details>
        </div>

        <div className="thrisus-filter-sheet__footer">
          <Button
            variant="outline"
            onClick={() => {
              onClearAll();
              onClose();
            }}
            data-testid="filter-sheet-clear"
          >
            Clear All
          </Button>
          <Button
            variant="burnished"
            fullWidth
            onClick={() => {
              onApply({ ...draft, page: 1 });
              onClose();
            }}
            data-testid="filter-sheet-apply"
          >
            {ctaLabel}
          </Button>
        </div>
      </div>
    </>
  );
}
