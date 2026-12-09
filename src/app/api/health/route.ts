import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse, type NextRequest } from "next/server";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import {
  getCloudinaryServerEnv,
  getRazorpayServerEnv,
  getRazorpayWebhookSecret,
  getShiprocketServerEnv,
  getShiprocketWebhookSecret,
} from "@/lib/env.server";
import { logStructuredEvent } from "@/lib/observability/logger";

export const dynamic = "force-dynamic";

function checkBooleanSafe(fn: () => boolean): { ok: boolean; errorCode: string | null } {
  try {
    return { ok: fn(), errorCode: null };
  } catch {
    return { ok: false, errorCode: "ENV_CHECK_FAILED" };
  }
}

export async function GET(request?: NextRequest) {
  const startedAt = Date.now();
  const requestId = request?.headers.get("x-request-id") ?? crypto.randomUUID();
  let appEnv = process.env.APP_ENV ?? "local";
  let hasAssetsBinding = false;
  let hasImagesBinding = false;

  try {
    const { env } = await getCloudflareContext({ async: true });
    if (typeof env.APP_ENV === "string" && env.APP_ENV.length > 0) {
      appEnv = env.APP_ENV;
    }
    hasAssetsBinding = Boolean(env.ASSETS);
    hasImagesBinding = Boolean(env.IMAGES);
  } catch {
    // Fallback when invoked outside OpenNext context (e.g. unit test).
  }

  const supabaseCheck = checkBooleanSafe(() => hasPublicSupabaseEnv());
  const cloudinaryCheck = checkBooleanSafe(() => Boolean(getCloudinaryServerEnv()));
  const razorpayCheck = checkBooleanSafe(() => Boolean(getRazorpayServerEnv()));
  const razorpayWebhookCheck = checkBooleanSafe(() =>
    Boolean(getRazorpayWebhookSecret())
  );
  const shiprocketCheck = checkBooleanSafe(() => Boolean(getShiprocketServerEnv()));
  const shiprocketWebhookCheck = checkBooleanSafe(() =>
    Boolean(getShiprocketWebhookSecret())
  );

  const anyConfigError =
    supabaseCheck.errorCode ||
    cloudinaryCheck.errorCode ||
    razorpayCheck.errorCode ||
    razorpayWebhookCheck.errorCode ||
    shiprocketCheck.errorCode ||
    shiprocketWebhookCheck.errorCode;

  if (anyConfigError) {
    logStructuredEvent({
      level: "warn",
      event: "health.config_warning",
      route: "/api/health",
      requestId,
      environment: appEnv,
      provider: "cloudflare",
      durationMs: Date.now() - startedAt,
      status: 200,
      safeErrorCode: anyConfigError,
    });
  }

  return NextResponse.json(
    {
      ok: true,
      service: "thrisus-storefront",
      runtime: "opennext-cloudflare",
      environment: appEnv,
      requestId,
      bindings: {
        assets: hasAssetsBinding,
        images: hasImagesBinding,
      },
      integrations: {
        supabaseConfigured: supabaseCheck.ok,
        cloudinaryConfigured: cloudinaryCheck.ok,
        razorpayConfigured: razorpayCheck.ok,
        razorpayWebhookConfigured: razorpayWebhookCheck.ok,
        shiprocketConfigured: shiprocketCheck.ok,
        shiprocketWebhookConfigured: shiprocketWebhookCheck.ok,
      },
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "x-request-id": requestId,
      },
    }
  );
}
