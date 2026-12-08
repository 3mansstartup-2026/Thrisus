import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * OpenNext Cloudflare adapter configuration for THRISUS.
 *
 * Incremental cache starts unconfigured (stateless SSR / dynamic routes) in T0.1
 * so local preview and CI run without pre-provisioned R2/KV resources.
 * When public catalog ISR caching is enabled in Phase 1+, wire an R2 bucket
 * (`NEXT_INC_CACHE_R2_BUCKET`) or KV namespace here per ADR-001.
 */
export default defineCloudflareConfig({});
