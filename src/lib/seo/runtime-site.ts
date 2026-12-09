import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { buildRobotsRules } from "./robots-rules";

export { buildRobotsRules };

export interface RuntimeSiteConfig {
  appEnv: string;
  isProduction: boolean;
  origin: string;
}

const DEFAULT_FALLBACK_ORIGIN = "https://thrisus.example";

function normalizeOrigin(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return DEFAULT_FALLBACK_ORIGIN;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.origin;
    }
  } catch {
    // Fall back safely when NEXT_PUBLIC_APP_URL is malformed in local/CI test envs.
  }

  return DEFAULT_FALLBACK_ORIGIN;
}

/**
 * Resolves runtime environment name and canonical site origin safely across both
 * Next.js/Node unit execution and Cloudflare Worker runtime bindings.
 */
export async function resolveRuntimeSiteConfig(): Promise<RuntimeSiteConfig> {
  let appEnv =
    process.env.APP_ENV?.trim() ||
    process.env.NEXT_PUBLIC_SITE_ENV?.trim() ||
    "local";
  let rawUrl = process.env.NEXT_PUBLIC_APP_URL;

  try {
    const { env } = await getCloudflareContext({ async: true });
    if (typeof env.APP_ENV === "string" && env.APP_ENV.trim().length > 0) {
      appEnv = env.APP_ENV.trim();
    }
    const envRecord = env as unknown as Record<string, unknown>;
    if (
      typeof envRecord.NEXT_PUBLIC_APP_URL === "string" &&
      envRecord.NEXT_PUBLIC_APP_URL.trim().length > 0
    ) {
      rawUrl = envRecord.NEXT_PUBLIC_APP_URL;
    }
  } catch {
    // Expected outside OpenNext worker runtime (e.g., Next server/Vitest).
  }

  return {
    appEnv,
    isProduction: appEnv === "production",
    origin: normalizeOrigin(rawUrl),
  };
}
