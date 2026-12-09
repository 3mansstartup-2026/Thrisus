# THRISUS Royal Adornments

Mobile-first imitation-jewelry e-commerce storefront built with **Next.js + TypeScript** on **Cloudflare Workers** via **`@opennextjs/cloudflare`**.

## Project Documentation

- Delivery plan: [THRISUS_ECOMMERCE_DELIVERY_PLAN.md](docs/THRISUS_ECOMMERCE_DELIVERY_PLAN.md)
- Execution guide: [THRISUS_Build_Execution_Guide.md](docs/THRISUS_Build_Execution_Guide.md)
- Runtime ADR: [ADR-001-opennext-cloudflare-workers.md](docs/adr/ADR-001-opennext-cloudflare-workers.md)
- Supabase & RLS testing guide: [supabase-testing.md](docs/supabase-testing.md)
- Orders, COD & Razorpay contract (T3.2): [T3.2-orders-razorpay.md](docs/T3.2-orders-razorpay.md)
- Shiprocket fulfilment & tracking contract (T3.3): [T3.3-shiprocket.md](docs/T3.3-shiprocket.md)
- Admin order operations & customer timeline (T3.4): [T3.4-order-operations.md](docs/T3.4-order-operations.md)

## Prerequisites

- Node.js `>= 22.18` (CI runs Node 22)
- npm
- Linux / WSL2 recommended for OpenNext production builds (see ADR-001)

## Environment Setup

1. Copy `.env.example` to `.env.local` for Next.js local dev and `.dev.vars` for local Wrangler/OpenNext Worker preview.
2. Fill only synthetic/dev/test-mode values locally. Never commit `.env.local`, `.dev.vars`, or real credentials.
3. For Cloudflare Workers staging, configure non-secret vars in `wrangler.jsonc` under `env.staging.vars` and upload secrets with `npx wrangler secret put <VAR_NAME> --env staging`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js local development server with OpenNext dev bindings |
| `npm run build` | Run Next.js production build |
| `npm run build:worker` | Build `.open-next/worker.js` and `.open-next/assets` via OpenNext |
| `npm run preview` | Build/run local Cloudflare Worker preview (`workerd`) |
| `npm run cf-typegen` | Generate `cloudflare-env.d.ts` from `wrangler.jsonc` (append `-- --include-runtime=false` if `workerd` is blocked by host Application Control) |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (`eslint-config-next`) |
| `npm run test:unit` | Run Vitest unit and `@security` checks |
| `npm run test:security` | Run tagged `@security` checks in Vitest |
| `npm run test:e2e` | Run all Playwright tests against OpenNext Worker preview |
| `npm run test:smoke` | Run `@smoke` Playwright tests |
| `npm run test:responsive` | Run `@responsive` Playwright viewport tests (`360x800`, `390x844`, `768x1024`, `1366x768`) |
| `npm run upload:staging` | Upload a staging Worker version without shifting traffic |
| `npm run deploy:staging` | Deploy Worker bundle to Cloudflare `staging` environment |
| `npm run rollback:staging` | Roll back Cloudflare `staging` environment to the previous version |

## Test Tags

- `@smoke`: Verifies `/` and `/api/health` on the OpenNext Worker preview.
- `@responsive`: Verifies layout, zero horizontal overflow, and >= 44×44 px touch targets at `360×800`, `390×844`, `768×1024`, and `1366×768`.
- `@security`: Verifies `.env.example` placeholder hygiene and scans built client assets (`.next/static` and `.open-next/assets`) using dummy canary assertions to confirm server-only secrets/names are absent.
