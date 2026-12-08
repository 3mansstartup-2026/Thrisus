import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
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

  return NextResponse.json(
    {
      ok: true,
      service: "thrisus-storefront",
      runtime: "opennext-cloudflare",
      environment: appEnv,
      bindings: {
        assets: hasAssetsBinding,
        images: hasImagesBinding,
      },
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
