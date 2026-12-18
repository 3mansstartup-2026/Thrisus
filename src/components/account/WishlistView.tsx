"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { removeWishlistItemAction } from "@/app/account/actions";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { Button } from "@/components/ui/Button";
import type { CustomerWishlistItemDTO } from "@/lib/customer/types";

export function WishlistView({
  isAuthenticated,
  initialItems,
}: {
  isAuthenticated: boolean;
  initialItems: CustomerWishlistItemDTO[];
}) {
  const [items, setItems] = useState(initialItems);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!isAuthenticated) {
    return (
      <section className="auth-card" aria-labelledby="wishlist-signin-heading">
        <h2 id="wishlist-signin-heading">Sign in to view your saved pieces</h2>
        <p className="auth-lead">
          Your wishlist is saved securely to your THRISHU’S ORNAMENTS account so it
          stays available across devices.
        </p>
        <div className="thrisus-account-cta-row">
          <Button href="/auth/sign-in?next=%2Fwishlist" variant="primary">
            Sign in to Wishlist
          </Button>
          <Button href="/collections" variant="secondary">
            Browse Collections
          </Button>
        </div>
      </section>
    );
  }

  const handleRemove = (productId: string) => {
    setError(null);
    startTransition(async () => {
      const result = await removeWishlistItemAction(productId);
      if (!result.ok) {
        setError(result.error);
        setSessionExpired(Boolean(result.sessionExpired));
        return;
      }
      setItems((prev) => prev.filter((item) => item.product.id !== productId));
    });
  };

  return (
    <section aria-labelledby="wishlist-items-heading">
      <h2 id="wishlist-items-heading" className="thrisus-account-section-title">
        Saved adornments ({items.length})
      </h2>

      {error ? (
        <div className="auth-alert auth-alert-error" role="alert">
          <p style={{ margin: 0 }}>{error}</p>
          {sessionExpired ? (
            <p style={{ margin: "0.375rem 0 0" }}>
              <Link href="/auth/sign-in?next=%2Fwishlist&reason=session_expired">
                Sign in again
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="auth-card">
          <p className="auth-lead">
            Your wishlist is currently empty. Save your favorite pieces while
            exploring our collections.
          </p>
          <Button href="/collections" variant="primary">
            Explore Collections
          </Button>
        </div>
      ) : (
        <ul className="thrisus-wishlist-grid">
          {items.map(({ wishlistItemId, product }) => {
            const href = `/products/${encodeURIComponent(product.slug)}`;
            return (
              <li
                key={wishlistItemId}
                className="auth-card thrisus-wishlist-item"
                data-testid={`wishlist-item-${product.slug}`}
              >
                <Link href={href} className="thrisus-wishlist-item__media">
                  {product.heroImage?.url ? (
                    <Image
                      src={product.heroImage.url}
                      alt={product.heroImage.altText}
                      width={120}
                      height={150}
                      className="thrisus-wishlist-item__img"
                    />
                  ) : (
                    <div className="thrisus-wishlist-item__placeholder" aria-hidden="true">
                      THRISHU’S
                    </div>
                  )}
                </Link>

                <div className="thrisus-wishlist-item__body">
                  {product.categoryName ? (
                    <p className="thrisus-product-card__category">
                      {product.categoryName}
                    </p>
                  ) : null}
                  <h3 className="thrisus-wishlist-item__title">
                    <Link href={href}>{product.title}</Link>
                  </h3>
                  <p className="thrisus-product-card__price thrisus-tabular">
                    {formatInrFromPaise(product.pricePaise)}
                  </p>
                  <p className="thrisus-wishlist-item__stock">
                    {product.inStock ? "In Stock" : "Currently Out of Stock"}
                  </p>

                  <div className="thrisus-address-card__actions">
                    <Button href={href} variant="secondary" size="sm">
                      View Piece
                    </Button>
                    <button
                      type="button"
                      className="auth-secondary-btn"
                      onClick={() => handleRemove(product.id)}
                      disabled={pending}
                      aria-label={`Remove ${product.title} from wishlist`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
