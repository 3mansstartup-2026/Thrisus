import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { wishlistProductSchema } from "@/lib/customer/schemas";
import {
  addProductToWishlist,
  CustomerServiceError,
  listCustomerWishlist,
  removeProductFromWishlist,
} from "@/lib/customer/service";

export const dynamic = "force-dynamic";

function unauthorizedResponse() {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "SESSION_REQUIRED",
        message: "Please sign in to access your saved wishlist.",
      },
    },
    { status: 401, headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET() {
  const session = await getCurrentSessionContext();
  if (!session) {
    return unauthorizedResponse();
  }

  try {
    const items = await listCustomerWishlist(session.user.id);
    return NextResponse.json(
      { ok: true, items },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "WISHLIST_UNAVAILABLE",
          message: "Unable to load wishlist right now.",
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getCurrentSessionContext();
  if (!session) {
    return unauthorizedResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: { code: "INVALID_BODY", message: "Invalid JSON payload." },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const { productId } = wishlistProductSchema.parse(body);
    await addProductToWishlist(session.user.id, productId);
    return NextResponse.json(
      { ok: true, saved: true, productId },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INVALID_PRODUCT",
            message: err.issues[0]?.message ?? "Invalid product identifier.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (err instanceof CustomerServiceError && err.code === "NOT_FOUND") {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "PRODUCT_NOT_FOUND", message: "Product not found." },
        },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "WISHLIST_ERROR",
          message: "Unable to update wishlist.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getCurrentSessionContext();
  if (!session) {
    return unauthorizedResponse();
  }

  const queryProductId = new URL(request.url).searchParams.get("productId");
  let rawProductId: unknown = queryProductId;

  if (!rawProductId) {
    try {
      const body = (await request.json()) as { productId?: unknown };
      rawProductId = body?.productId;
    } catch {
      rawProductId = null;
    }
  }

  try {
    const { productId } = wishlistProductSchema.parse({ productId: rawProductId });
    await removeProductFromWishlist(session.user.id, productId);
    return NextResponse.json(
      { ok: true, saved: false, productId },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INVALID_PRODUCT",
            message: err.issues[0]?.message ?? "Invalid product identifier.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "WISHLIST_ERROR",
          message: "Unable to remove item from wishlist.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
