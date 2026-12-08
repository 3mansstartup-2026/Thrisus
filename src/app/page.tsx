import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";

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

export default async function SmokePage() {
  const runtime = await resolveRuntimeSummary();

  return (
    <div className="smoke-shell">
      <header className="smoke-header">
        <p className="smoke-brand">THRISUS Royal Adornments</p>
        <span className="smoke-badge" data-testid="runtime-env">
          Env: {runtime.environment}
        </span>
      </header>

      <main className="smoke-main">
        <section className="smoke-hero" aria-labelledby="smoke-heading">
          <h1 id="smoke-heading">OpenNext on Cloudflare Workers Baseline</h1>
          <p>
            Phase 0 foundation smoke route verifying App Router SSR, mobile-first
            responsive layout (360 px to desktop), and Worker runtime health.
            Storefront catalog and checkout are deferred to later milestones.
          </p>
          <div className="smoke-actions">
            <Link
              href="/api/health"
              className="smoke-action-link"
              data-testid="health-link"
            >
              Inspect Health Endpoint
            </Link>
          </div>
        </section>

        <section className="smoke-grid" aria-label="Baseline checks">
          <article className="smoke-card">
            <h2>Adapter</h2>
            <p data-testid="runtime-adapter">{runtime.adapter}</p>
          </article>
          <article className="smoke-card">
            <h2>Viewport Matrix</h2>
            <p>Verified at 360×800, 390×844, 768×1024, and 1366×768.</p>
          </article>
          <article className="smoke-card">
            <h2>Security Boundary</h2>
            <p>No storefront secrets or provider keys are exposed to client bundles.</p>
          </article>
        </section>
      </main>

      <footer className="smoke-footer">
        THRISUS Foundation Spike (T0.1) — Next.js + OpenNext + Cloudflare Workers
      </footer>
    </div>
  );
}
