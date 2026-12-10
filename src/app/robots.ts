import type { MetadataRoute } from "next";
import { buildRobotsRules, resolveRuntimeSiteConfig } from "@/lib/seo/runtime-site";

export const dynamic = "force-dynamic";

/**
 * Generates crawler directives (`/robots.txt`) dynamically from the active environment.
 * Non-production workers disallow indexing completely; production protects admin,
 * API, account, checkout, auth, and unapproved draft routes.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const config = await resolveRuntimeSiteConfig();
  return buildRobotsRules(config.appEnv, config.origin);
}
