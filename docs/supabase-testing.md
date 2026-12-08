# Supabase Environments, Migrations, and `@auth` / `@rls` / `@security` Testing

## 1. Environment Separation

Never share credentials across environments or run local seed scripts against production.

| Environment | Supabase Target | Secrets Storage | Migrations |
|---|---|---|---|
| **Local dev** | `npx supabase start` (`http://127.0.0.1:54321`) | `.env.local` / `.dev.vars` (gitignored) | `npx supabase db reset` applies `supabase/migrations/*` + `supabase/seed.sql` |
| **Staging** | Dedicated Supabase staging project | Cloudflare Workers secrets (`wrangler secret put ... --env staging`) + GitHub staging env | `npx supabase link` to staging + `npx supabase db push` (forward-only) |
| **Production** | Dedicated Supabase production project (gated) | Cloudflare Workers production secrets (owner-managed) | Forward-only reviewed migrations after staging verification; **never** run `seed.sql` |

## 2. Reproducible Migrations & Generated Types

1. Add additive SQL migrations under `supabase/migrations/` (`YYYYMMDDHHMMSS_short_name.sql`). Never edit an already-deployed migration.
2. Enable RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) and `REVOKE ALL` before explicit `GRANT`s in the same migration.
3. Regenerate `src/types/database.types.ts` after schema changes against local Supabase:
   ```bash
   npm run db:types
   ```

## 3. Agreed Test Runners & How to Run Checks

- **Node built-in test runner (`node --test`, Node >= 22.18):** `@auth` contract/RBAC checks, `@rls-static` SQL policy checks, `@rls-live` Supabase PostgREST matrix, and `@security` bundle/boundary checks.
- **Supabase pgTAP (`npx supabase test db`):** Database-level RLS assertions in `supabase/tests/01_rls_matrix.sql` across `anon`, `Customer A`, `Customer B`, `Owner`, `Catalog Manager`, `Fulfillment`, and `Support`.
- **Playwright (`npm run test:e2e`):** Browser `@smoke`, `@responsive`, and `@auth` redirect/form/session checks.

### Commands

```bash
# Static security, auth contract, and SQL RLS invariant checks (no DB required)
npm run test:auth
npm run test:rls:static
npm run test:security

# Live database RLS matrix (requires local Supabase running via `npm run db:start`)
npm run db:reset
npm run db:test
SUPABASE_TEST_URL=http://127.0.0.1:54321 \
SUPABASE_TEST_PUBLISHABLE_KEY=<local_anon_key> \
SUPABASE_TEST_SERVICE_ROLE_KEY=<local_service_role_key> \
npm run test:rls:live

# Playwright auth route & responsive checks (set E2E_SUPABASE_LIVE=1 for live sign-in)
npm run test:e2e -- --grep "@auth"
```
