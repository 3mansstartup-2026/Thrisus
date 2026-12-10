"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import { SEARCH_SUGGESTIONS } from "@/components/layout/navigation-data";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";

export interface SearchDrawerProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Accessible slide-down search trigger overlay for mobile and desktop viewports.
 * Navigates to `/search?q=...` using safe URL encoding without raw SQL/query interpolation.
 */
export function SearchDrawer({ open, onClose }: SearchDrawerProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useDialogFocusTrap(open, containerRef, inputRef, onClose);

  if (!open) {
    return null;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    onClose();
    if (trimmed.length > 0) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/search");
    }
  };

  return (
    <>
      <div
        className="thrisus-backdrop"
        aria-hidden="true"
        onClick={onClose}
        data-testid="search-drawer-backdrop"
      />
      <div
        ref={containerRef}
        id="thrisus-search-drawer"
        className="thrisus-search-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="search-drawer-title"
        data-testid="search-drawer"
      >
        <Container>
          <div className="thrisus-search-drawer__header">
            <h2 id="search-drawer-title" className="thrisus-search-drawer__title">
              Search Royal Adornments
            </h2>
            <IconButton
              aria-label="Close search"
              onClick={onClose}
              data-testid="search-drawer-close"
            >
              <CloseIcon />
            </IconButton>
          </div>

          <form
            className="thrisus-search-drawer__form"
            onSubmit={handleSubmit}
            role="search"
            aria-label="Catalog search"
          >
            <div className="thrisus-search-drawer__input-wrap">
              <label htmlFor="thrisus-search-input" className="thrisus-sr-only">
                Search necklaces, bridal sets, earrings, or bangles
              </label>
              <input
                ref={inputRef}
                id="thrisus-search-input"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search bridal chokers, kundan, bangles..."
                className="thrisus-search-drawer__input"
              />
              {query.length > 0 ? (
                <IconButton
                  aria-label="Clear search text"
                  className="thrisus-search-drawer__clear"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                >
                  <CloseIcon />
                </IconButton>
              ) : null}
            </div>

            <Button type="submit" variant="primary">
              Search
            </Button>
          </form>

          <div className="thrisus-search-drawer__chips" aria-label="Popular searches">
            {SEARCH_SUGGESTIONS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="thrisus-chip-link"
                onClick={onClose}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </Container>
      </div>
    </>
  );
}
