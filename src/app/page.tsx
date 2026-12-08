import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/SectionHeading";

export const dynamic = "force-dynamic";

async function resolveRuntimeSummary(): Promise<{
  environment: string;
  adapter: string;
}> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const appEnv =
      typeof env.APP_ENV === "string" && env.APP_ENV.length > 0
        ? env.APP_ENV
        : process.env.APP_ENV ?? "local";
    return {
      environment: appEnv,
      adapter: "@opennextjs/cloudflare",
    };
  } catch {
    return {
      environment: process.env.APP_ENV ?? "local",
      adapter: "next-dev-fallback",
    };
  }
}

export default async function StorefrontFoundationPage() {
  const runtime = await resolveRuntimeSummary();

  return (
    <StorefrontShell>
      <section className="smoke-hero" aria-labelledby="smoke-heading">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            marginBottom: "0.75rem",
          }}
        >
          <Badge tone="gold">Phase 0 • Design System T0.3</Badge>
          <Badge tone="lavender" data-testid="runtime-env">
            Env: {runtime.environment}
          </Badge>
        </div>

        <h1 id="smoke-heading">OpenNext on Cloudflare Workers Baseline</h1>
        <p>
          Mobile-first THRISUS Royal Adornments visual foundation (Warm Alabaster,
          Whisper Lavender, Deep Royal Velvet Plum, and Champagne Gold) integrated
          with the Phase 0 Worker runtime and responsive navigation shell.
        </p>

        <div className="smoke-actions">
          <Link
            href="/api/health"
            className="smoke-action-link"
            data-testid="health-link"
          >
            Inspect Health Endpoint
          </Link>
          <Button href="/auth/sign-in" variant="secondary">
            Customer Sign In
          </Button>
        </div>
      </section>

      <section aria-labelledby="foundation-checks-heading" style={{ marginTop: "2rem" }}>
        <SectionHeading
          id="foundation-checks-heading"
          eyebrow="Foundation Matrix"
          title="Storefront System & Runtime"
          subtitle="Verified across 360px, 390px, tablet, and desktop viewports with >= 44px touch targets."
        />

        <div className="smoke-grid">
          <article className="smoke-card">
            <h2>Adapter</h2>
            <p data-testid="runtime-adapter">{runtime.adapter}</p>
          </article>
          <article className="smoke-card smoke-card--lavender">
            <h2>Luxury Purple Tokens</h2>
            <p>
              Canvas #FCFBF9, Soft Surface #F5F0F9, Primary Plum #2D0E45, and
              Champagne Gold #C6A365.
            </p>
          </article>
          <article className="smoke-card">
            <h2>Security Boundary</h2>
            <p>
              Public navigation excludes staff /admin routes and exposes zero
              customer PII or server secrets.
            </p>
          </article>
        </div>
      </section>
    </StorefrontShell>
  );
}
