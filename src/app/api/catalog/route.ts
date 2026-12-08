import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import {
  CatalogUnavailableError,
  listPublishedCatalog,
} from "@/lib/catalog/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawQuery: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    rawQuery[key] = value;
  }

  try {
    const catalog = await listPublishedCatalog(rawQuery);
    return NextResponse.json(
      { ok: true, ...catalog },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INVALID_QUERY",
            message: err.issues[0]?.message ?? "Invalid catalog query parameters.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (err instanceof CatalogUnavailableError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "CATALOG_UNAVAILABLE",
            message: "Catalog service is currently unavailable.",
          },
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "CATALOG_ERROR",
          message: "Unable to load catalog.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
