import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import {
  CatalogUnavailableError,
  getPublishedProductBySlug,
} from "@/lib/catalog/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  try {
    const product = await getPublishedProductBySlug(slug);
    if (!product) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "PRODUCT_NOT_FOUND",
            message: "Product not found.",
          },
        },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { ok: true, product },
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
            code: "INVALID_SLUG",
            message: err.issues[0]?.message ?? "Invalid product slug.",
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
          code: "PRODUCT_ERROR",
          message: "Unable to load product.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
