"use client";

import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

/**
 * Branded client-side route error boundary hiding raw error stacks/PII
 * while offering safe retry and storefront navigation controls.
 */
export default function GlobalStorefrontError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <StorefrontShell>
      <section
        className="thrisus-empty-state"
        role="alert"
        aria-labelledby="storefront-error-heading"
        data-testid="storefront-error-boundary"
      >
        <Badge tone="plum">Temporary Interruption</Badge>
        <h1 id="storefront-error-heading" className="thrisus-empty-state__title">
          We could not load this page cleanly
        </h1>
        <p className="thrisus-empty-state__copy">
          Please try again or return to our curated collections. No order or
          payment state was changed by this view error.
        </p>
        <div className="thrisus-plp__empty-actions">
          <Button type="button" variant="primary" onClick={() => reset()}>
            Try Again
          </Button>
          <Button href="/" variant="outline">
            Return Home
          </Button>
        </div>
      </section>
    </StorefrontShell>
  );
}
