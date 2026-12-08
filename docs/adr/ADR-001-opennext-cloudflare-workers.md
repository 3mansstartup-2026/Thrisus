# ADR-001: Next.js + OpenNext on Cloudflare Workers Runtime Baseline

- **Status:** Accepted (Phase 0 / T0.1 Spike)
- **Owner:** Munees
- **Reviewer:** KeerthiVasan
- **Date:** 2026-12-08

## Context

THRISUS Royal Adornments requires a mobile-first Next.js + TypeScript storefront and a separate `/admin` route group deployed on Cloudflare Workers. Cloudflare currently recommends `vinext` for new Workers apps, while the THRISUS delivery plan (`docs/THRISUS_ECOMMERCE_DELIVERY_PLAN.md`) standardizes on Next.js App Router with `@opennextjs/cloudflare`.

## Decision

Retain **Next.js + TypeScript** on **Cloudflare Workers** via **`@opennextjs/cloudflare`**. Do not switch to `vinext` or another hosting provider without a new ADR and team/client sign-off.

### Pinned Runtime Versions

| Package | Pinned Version | Role |
|---|---|---|
| `next` | `16.5.1` | Next.js App Router framework |
| `@opennextjs/cloudflare` | `1.20.20` | Cloudflare Workers adapter |
| `wrangler` | `4.171.1` | Workers local preview, deploy, rollback CLI |
| `react` / `react-dom` | `19.3.1` | UI runtime |
| `typescript` | `5.9.3` | Strict typechecking (`eslint-config-next` `<6.1.0` range) |

### Compatibility Flags & Bindings (`wrangler.jsonc`)

- **`compatibility_date`:** `"2026-12-03"`
- **`compatibility_flags`:** `["nodejs_compat", "global_fetch_strictly_public"]`
  - Enables Node.js core APIs required by Next.js server rendering and future payment/webhook crypto verification inside `workerd`.
- **`ASSETS` binding:** Serves static assets generated in `.open-next/assets`.
- **`IMAGES` binding:** Declared for Cloudflare image optimization fallback on Next.js `<Image />`.
- **`observability.enabled`:** `true` for Worker logs/metrics without logging request bodies, secrets, or PII.
- **Per-environment separation:** Top-level config targets `local` (`APP_ENV=local`), while `env.staging` targets `thrisus-storefront-staging` (`APP_ENV=staging`). Production is intentionally unprovisioned in T0.1.

### Supported Features Verified in Baseline

- App Router (`src/app/page.tsx`) with dynamic SSR (`export const dynamic = "force-dynamic"`).
- Route Handlers (`src/app/api/health/route.ts`) reading Cloudflare bindings via `getCloudflareContext({ async: true })`.
- Local Next.js dev integration via `initOpenNextCloudflareForDev()` in `next.config.ts`.

### Image & Cache Strategy

- **Images:** Product media will be hosted on Cloudinary and delivered via responsive Cloudinary HTTPS URLs (`res.cloudinary.com` allowed in `next.config.ts`). The Wrangler `IMAGES` binding supports any non-Cloudinary Next.js `<Image />` optimization needs.
- **Caching:** `open-next.config.ts` starts with `defineCloudflareConfig({})` (no pre-provisioned R2 or KV incremental cache binding) so local Worker preview and CI run without external Cloudflare state. When public catalog ISR caching is introduced in Phase 1+, attach an R2 bucket (`NEXT_INC_CACHE_R2_BUCKET`) or KV namespace (`NEXT_INC_CACHE_KV`) and `WORKER_SELF_REFERENCE` per environment. Never cache `/admin`, auth sessions, cart/checkout APIs, or customer-specific responses.

### Known Limitations & Guardrails

1. **No Node.js Middleware:** OpenNext on Cloudflare Workers does not support Node.js runtime middleware. Keep authorization checks inside Server Components, Route Handlers, and Server Actions (`requireStaffRole()`), which also satisfies our defense-in-depth trust boundary.
2. **Windows vs Linux Builds:** Upstream `@opennextjs/cloudflare` notes that Windows native builds may encounter path/tooling quirks compared to Linux/WSL2, and locked-down Windows hosts with Application Control (WDAC) block unsigned native binaries inside `node_modules` (`workerd.exe`, `next-swc.win32-x64-msvc.node`, `rolldown` native `.node`). CI executes `npm run build:worker`, `npm run test:security`, `npm run test:unit`, and `npm run test:e2e` on `ubuntu-latest` to guarantee deterministic Linux Worker bundles and runtime preview verification.
3. **Secrets Isolation:** Server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `CLOUDINARY_API_SECRET`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SHIPROCKET_API_PASSWORD`, `SHIPROCKET_WEBHOOK_SECRET`) must never be prefixed with `NEXT_PUBLIC_`, stored in `wrangler.jsonc`, or committed to Git. Use `.env.local` / `.dev.vars` locally and `wrangler secret put <NAME> --env staging` for staging.

## Staging Deploy & Rollback Procedure

### Staging Deploy

1. Ensure CI checks pass (`npm run typecheck`, `npm run lint`, `npm run build:worker`, `npm run test:unit`, `npm run test:e2e`).
2. Build the Worker bundle: `npm run build:worker`.
3. Optional pre-traffic version upload: `npm run upload:staging` (`opennextjs-cloudflare upload --env staging`) to obtain a preview Version URL.
4. Deploy to staging: `npm run deploy:staging` (`opennextjs-cloudflare deploy --env staging`).
5. Verify staging `/` and `/api/health` return HTTP 200 with `"environment": "staging"` and no secrets in output.

### Rollback

1. Revert staging immediately to the previous stable deployment:
   ```bash
   npm run rollback:staging
   # or for a specific known-good deployment ID:
   npx wrangler rollback <DEPLOYMENT_ID> --env staging
   ```
2. Verify `/` and `/api/health` on staging recover cleanly.
3. Inspect Cloudflare Workers Observability logs before preparing a fix-forward release.

## Consequences

- Downstream milestones (`T0.2` Supabase baseline, `T0.3` design system) share a pinned, CI-verified OpenNext + Wrangler runtime contract.
- Any dependency upgrade to `next`, `@opennextjs/cloudflare`, or `wrangler` must re-run `npm run build:worker` and Worker preview smoke/responsive/security checks.
