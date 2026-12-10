export interface RobotsRuleConfig {
  rules: {
    userAgent: string;
    allow?: string;
    disallow: string | string[];
  };
  sitemap?: string;
}

/**
 * Pure helper mapping environment and site origin into MetadataRoute.Robots rules.
 * Blocks all crawler indexing in non-production environments and protects private
 * customer, checkout, admin, API, and unapproved draft routes in production.
 */
export function buildRobotsRules(
  appEnv: string,
  origin: string
): RobotsRuleConfig {
  if (appEnv !== "production") {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/api/",
        "/account/",
        "/auth/",
        "/cart",
        "/checkout",
        "/orders/",
        "/wishlist",
        // Keep draft legal notices disallowed until client acceptance removes noindex.
        "/contact",
        "/policies/",
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
