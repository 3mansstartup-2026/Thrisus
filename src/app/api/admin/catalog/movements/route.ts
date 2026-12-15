import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_RESPONSE_HEADERS,
  requireAdminApiAccess,
} from "@/lib/admin/guards";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export interface StockMovementEntryDTO {
  id: string;
  variantId: string;
  sku: string;
  productTitle: string;
  deltaQuantity: number;
  balanceAfter: number;
  reason: string;
  orderRef: string | null;
  createdAt: string;
}

export interface ActiveReservationEntryDTO {
  id: string;
  variantId: string;
  sku: string;
  productTitle: string;
  quantity: number;
  quoteId: string;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiAccess("catalog_read");
  if (!auth.ok) {
    return auth.response;
  }

  const skuFilter =
    new URL(request.url).searchParams.get("sku")?.trim().toLowerCase() ?? "";

  if (!hasPublicSupabaseEnv()) {
    return NextResponse.json(
      { ok: true, movements: [], activeReservations: [], isPreviewMode: true },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  let supabase: ReturnType<typeof createSupabaseAdminClient>;
  try {
    supabase = createSupabaseAdminClient();
  } catch {
    return NextResponse.json(
      { ok: true, movements: [], activeReservations: [], isPreviewMode: true },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  }

  try {
    const nowIso = new Date().toISOString();
    const [movRes, resvRes] = await Promise.all([
      supabase
        .from("inventory_movements")
        .select(
          "id, variant_id, delta_quantity, balance_after, reason, order_ref, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(80),
      supabase
        .from("inventory_reservations")
        .select(
          "id, variant_id, quote_id, quantity, status, expires_at, created_at"
        )
        .eq("status", "active")
        .gt("expires_at", nowIso)
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    const variantIds = Array.from(
      new Set([
        ...(movRes.data ?? []).map((m) => m.variant_id),
        ...(resvRes.data ?? []).map((r) => r.variant_id),
      ])
    );

    const variantMap = new Map<string, { sku: string; productTitle: string }>();
    if (variantIds.length > 0) {
      const { data: variants } = await supabase
        .from("product_variants")
        .select("id, sku, products(title)")
        .in("id", variantIds);

      for (const v of variants ?? []) {
        const prod = v.products as { title?: string } | null;
        variantMap.set(v.id, {
          sku: v.sku,
          productTitle: prod?.title ?? "Jewelry Piece",
        });
      }
    }

    const movements: StockMovementEntryDTO[] = (movRes.data ?? [])
      .map((m) => {
        const meta = variantMap.get(m.variant_id);
        return {
          id: m.id,
          variantId: m.variant_id,
          sku: meta?.sku ?? m.variant_id.slice(0, 8),
          productTitle: meta?.productTitle ?? "Jewelry Piece",
          deltaQuantity: m.delta_quantity,
          balanceAfter: m.balance_after,
          reason: m.reason,
          orderRef: m.order_ref,
          createdAt: m.created_at,
        };
      })
      .filter((row) =>
        skuFilter
          ? row.sku.toLowerCase().includes(skuFilter) ||
            row.productTitle.toLowerCase().includes(skuFilter)
          : true
      );

    const activeReservations: ActiveReservationEntryDTO[] = (resvRes.data ?? [])
      .map((r) => {
        const meta = variantMap.get(r.variant_id);
        return {
          id: r.id,
          variantId: r.variant_id,
          sku: meta?.sku ?? r.variant_id.slice(0, 8),
          productTitle: meta?.productTitle ?? "Jewelry Piece",
          quantity: r.quantity,
          quoteId: r.quote_id,
          status: r.status,
          expiresAt: r.expires_at,
          createdAt: r.created_at,
        };
      })
      .filter((row) =>
        skuFilter
          ? row.sku.toLowerCase().includes(skuFilter) ||
            row.productTitle.toLowerCase().includes(skuFilter)
          : true
      );

    return NextResponse.json(
      {
        ok: true,
        movements,
        activeReservations,
        isPreviewMode: false,
      },
      { status: 200, headers: ADMIN_RESPONSE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "MOVEMENTS_UNAVAILABLE",
          message: "Unable to load inventory movement ledger.",
        },
      },
      { status: 503, headers: ADMIN_RESPONSE_HEADERS }
    );
  }
}
