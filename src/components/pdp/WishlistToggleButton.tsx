"use client";

import Link from "next/link";
import { useState } from "react";
import { HeartIcon } from "@/components/ui/icons";

export interface WishlistToggleButtonProps {
  productId: string;
  productSlug: string;
  productTitle: string;
  initialSaved?: boolean;
}

export function WishlistToggleButton({
  productId,
  productSlug,
  productTitle,
  initialSaved = false,
}: WishlistToggleButtonProps) {
  const [saved, setSaved] = useState(initialSaved);
  const [pending, setPending] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleToggle = async () => {
    setPending(true);
    setNeedsSignIn(false);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/wishlist", {
        method: saved ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });

      if (response.status === 401) {
        setNeedsSignIn(true);
        setStatusMessage("Sign in to save this piece to your wishlist.");
        return;
      }

      if (!response.ok) {
        setStatusMessage("Unable to update wishlist right now.");
        return;
      }

      const nextSaved = !saved;
      setSaved(nextSaved);
      setStatusMessage(
        nextSaved
          ? `${productTitle} saved to your wishlist.`
          : `${productTitle} removed from your wishlist.`
      );
    } catch {
      setStatusMessage("Unable to update wishlist right now.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="thrisus-pdp-wishlist">
      <button
        type="button"
        className={`auth-secondary-btn thrisus-pdp-wishlist__btn${
          saved ? " thrisus-pdp-wishlist__btn--saved" : ""
        }`}
        aria-pressed={saved}
        disabled={pending}
        onClick={handleToggle}
        data-testid="pdp-save-wishlist-button"
      >
        <HeartIcon />
        <span>
          {pending
            ? "Updating..."
            : saved
            ? "Saved in Wishlist"
            : "Save to Wishlist"}
        </span>
      </button>

      {statusMessage ? (
        <p className="thrisus-pdp-wishlist__status" role="status">
          {statusMessage}{" "}
          {needsSignIn ? (
            <Link
              href={`/auth/sign-in?next=${encodeURIComponent(
                `/products/${productSlug}`
              )}`}
            >
              Sign in
            </Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
