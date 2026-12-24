import "server-only";
import { cache } from "react";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import {
  canRoleAccessAdminOrders,
  maskPhoneForSearchList,
  maskRecipientForSearchList,
  sanitizeOrderSearchToken,
  type AdminOrderListItemDTO,
} from "@/lib/admin/order-operations-schemas";
import { listAdminOrdersForStaff } from "@/lib/admin/order-operations-service";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { StaffRole } from "@/types/database.types";

export interface AdminShellCountsDTO {
  ordersPendingDispatch: number;
  lowStockVariants: number;
  activeOffers: number;
  openExceptions: number;
}

export interface AdminActionQueueItemDTO {
  id: string;
  kind: "dispatch" | "low_stock" | "reconciliation";
  title: string;
  subtitle: string;
  href: string;
  severity: "high" | "medium";
}

export interface AdminOverviewSnapshotDTO {
  grossRevenuePaise: number;
  totalOrders: number;
  prepaidOrders: number;
  codOrders: number;
  ordersReadyToShip: number;
  activeProducts: number;
  lowStockVariants: number;
  actionQueue: AdminActionQueueItemDTO[];
  recentOrders: AdminOrderListItemDTO[];
  canViewOrders: boolean;
}

export interface AdminSearchResultDTO {
  orders: Array<{
    orderId: string;
    orderNumber: string;
    customerLabel: string;
    status: string;
    totalPaise: number;
    href: string;
  }>;
  customers: Array<{
    id: string;
    name: string;
    contact: string;
    href: string;
  }>;
  products: Array<{
    id: string;
    title: string;
    slug: string;
    status: string;
    href: string;
  }>;
}

const EMPTY_COUNTS: AdminShellCountsDTO = {
  ordersPendingDispatch: 0,
  lowStockVariants: 0,
  activeOffers: 0,
  openExceptions: 0,
};

function getSafeAdminClient() {
  if (!hasPublicSupabaseEnv()) return null;
  try {
    return createSupabaseAdminClient();
  } catch {
    return null;
  }
}

export const getAdminShellCounts = cache(
  async (staffRole: StaffRole): Promise<AdminShellCountsDTO> => {
    const supabase = getSafeAdminClient();
    if (!supabase) return EMPTY_COUNTS;

    const canOrders = canRoleAccessAdminOrders(staffRole);
    const canCatalog = hasAdminPermission(staffRole, "catalog_read");

    try {
      const [pendingOrdersRes, lowStockRes, activeOffersRes, exceptionsRes] =
        await Promise.all([
          canOrders
            ? supabase
                .from("orders")
                .select("id", { count: "exact", head: true })
                .in("status", ["confirmed", "processing"])
            : Promise.resolve({ count: 0 }),
          canCatalog
            ? supabase
                .from("product_inventory")
                .select("variant_id", { count: "exact", head: true })
                .lte("stock_quantity", 5)
            : Promise.resolve({ count: 0 }),
          canCatalog
            ? supabase
                .from("promotions")
                .select("id", { count: "exact", head: true })
                .eq("active", true)
            : Promise.resolve({ count: 0 }),
          canOrders
            ? supabase
                .from("shipments")
                .select("id", { count: "exact", head: true })
                .in("status", ["exception", "rto"])
            : Promise.resolve({ count: 0 }),
        ]);

      return {
        ordersPendingDispatch: pendingOrdersRes.count ?? 0,
        lowStockVariants: lowStockRes.count ?? 0,
        activeOffers: activeOffersRes.count ?? 0,
        openExceptions: exceptionsRes.count ?? 0,
      };
    } catch {
      return EMPTY_COUNTS;
    }
  }
);

export async function getAdminOverviewSnapshot(
  session: AuthorizedAdminSession
): Promise<AdminOverviewSnapshotDTO> {
  const canViewOrders = canRoleAccessAdminOrders(session.staffRole);
  const canCatalog = hasAdminPermission(session.staffRole, "catalog_read");
  const supabase = getSafeAdminClient();

  if (!supabase) {
    return {
      grossRevenuePaise: 0,
      totalOrders: 0,
      prepaidOrders: 0,
      codOrders: 0,
      ordersReadyToShip: 0,
      activeProducts: 0,
      lowStockVariants: 0,
      actionQueue: [],
      recentOrders: [],
      canViewOrders,
    };
  }

  let grossRevenuePaise = 0;
  let totalOrders = 0;
  let prepaidOrders = 0;
  let codOrders = 0;
  let ordersReadyToShip = 0;
  let activeProducts = 0;
  let lowStockVariants = 0;
  let recentOrders: AdminOrderListItemDTO[] = [];
  const actionQueue: AdminActionQueueItemDTO[] = [];

  try {
    const [orderStatsRes, activeProdRes, lowStockRowsRes] = await Promise.all([
      canViewOrders
        ? supabase
            .from("orders")
            .select(
              "id, order_number, status, payment_method, payment_status, total_paise, needs_reconciliation, created_at"
            )
            .order("created_at", { ascending: false })
            .limit(200)
        : Promise.resolve({ data: [] }),
      canCatalog
        ? supabase
            .from("products")
            .select("id", { count: "exact", head: true })
            .eq("status", "active")
        : Promise.resolve({ count: 0 }),
      canCatalog
        ? supabase
            .from("product_inventory")
            .select(
              "variant_id, stock_quantity, reserved_quantity, product_variants(sku, product_id)"
            )
            .lte("stock_quantity", 5)
            .order("stock_quantity", { ascending: true })
            .limit(4)
        : Promise.resolve({ data: [] }),
    ]);

    const orderRows = orderStatsRes.data ?? [];
    totalOrders = orderRows.length;
    for (const row of orderRows) {
      if (row.status !== "cancelled" && row.status !== "refunded") {
        grossRevenuePaise += row.total_paise;
      }
      if (row.payment_method === "prepaid") prepaidOrders += 1;
      else codOrders += 1;

      if (row.status === "confirmed" || row.status === "processing") {
        ordersReadyToShip += 1;
        if (actionQueue.length < 6) {
          actionQueue.push({
            id: `dispatch-${row.id}`,
            kind: "dispatch",
            title: `Dispatch #${row.order_number}`,
            subtitle: `${row.status.toUpperCase()} • Awaiting Shiprocket AWB`,
            href: `/admin/orders/${encodeURIComponent(row.id)}`,
            severity: "high",
          });
        }
      } else if (row.needs_reconciliation && actionQueue.length < 6) {
        actionQueue.push({
          id: `recon-${row.id}`,
          kind: "reconciliation",
          title: `Reconcile #${row.order_number}`,
          subtitle: `Payment status: ${row.payment_status}`,
          href: `/admin/orders/${encodeURIComponent(row.id)}`,
          severity: "high",
        });
      }
    }

    activeProducts = activeProdRes.count ?? 0;
    const lowStockRows = lowStockRowsRes.data ?? [];
    lowStockVariants = lowStockRows.length;
    for (const inv of lowStockRows) {
      if (actionQueue.length >= 8) break;
      const available = Math.max(0, inv.stock_quantity - inv.reserved_quantity);
      const variantMeta = inv.product_variants as
        | { sku?: string; product_id?: string }
        | null;
      actionQueue.push({
        id: `stock-${inv.variant_id}`,
        kind: "low_stock",
        title: `Low stock: ${variantMeta?.sku ?? inv.variant_id}`,
        subtitle: `${available} unit(s) available`,
        href: variantMeta?.product_id
          ? `/admin/catalog/${encodeURIComponent(variantMeta.product_id)}`
          : "/admin/catalog",
        severity: available === 0 ? "high" : "medium",
      });
    }

    if (canViewOrders) {
      const listResult = await listAdminOrdersForStaff({
        session,
        rawQuery: {
          searchField: "all",
          reconciliationOnly: false,
          sortBy: "created_at",
          sortDir: "desc",
          page: 1,
          pageSize: 8,
        },
      }).catch(() => null);
      recentOrders = listResult?.orders ?? [];
    }
  } catch {
    // Graceful degraded snapshot on transient error
  }

  return {
    grossRevenuePaise,
    totalOrders,
    prepaidOrders,
    codOrders,
    ordersReadyToShip,
    activeProducts,
    lowStockVariants,
    actionQueue,
    recentOrders,
    canViewOrders,
  };
}

export async function searchAdminCommandCenter({
  session,
  query,
}: {
  session: AuthorizedAdminSession;
  query: string;
}): Promise<AdminSearchResultDTO> {
  const clean = sanitizeOrderSearchToken(query);
  if (!clean) {
    return { orders: [], customers: [], products: [] };
  }

  const supabase = getSafeAdminClient();
  if (!supabase) {
    return { orders: [], customers: [], products: [] };
  }

  const canOrders = canRoleAccessAdminOrders(session.staffRole);
  const canCatalog = hasAdminPermission(session.staffRole, "catalog_read");

  const [ordersRes, customersRes, productsRes] = await Promise.all([
    canOrders
      ? supabase
          .from("orders")
          .select("id, order_number, status, total_paise, address_snapshot")
          .or(
            `order_number.ilike.%${clean}%,postal_code.ilike.%${clean}%`
          )
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] }),
    canOrders
      ? supabase
          .from("profiles")
          .select("id, display_name, phone")
          .or(`display_name.ilike.%${clean}%,phone.ilike.%${clean}%`)
          .limit(5)
      : Promise.resolve({ data: [] }),
    canCatalog
      ? supabase
          .from("products")
          .select("id, title, slug, status")
          .or(`title.ilike.%${clean}%,slug.ilike.%${clean}%`)
          .limit(5)
      : Promise.resolve({ data: [] }),
  ]);

  return {
    orders: (ordersRes.data ?? []).map((row) => {
      const snap = (row.address_snapshot ?? {}) as {
        recipientName?: string;
        phone?: string;
      };
      return {
        orderId: row.id,
        orderNumber: row.order_number,
        customerLabel: `${maskRecipientForSearchList(
          snap.recipientName ?? "Customer"
        )} (${maskPhoneForSearchList(snap.phone ?? "")})`,
        status: row.status,
        totalPaise: row.total_paise,
        href: `/admin/orders/${encodeURIComponent(row.id)}`,
      };
    }),
    customers: (customersRes.data ?? []).map((row) => ({
      id: row.id,
      name: row.display_name || "Customer",
      contact: row.phone ?? "No phone",
      href: "/admin/customers",
    })),
    products: (productsRes.data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      status: row.status,
      href: `/admin/catalog/${encodeURIComponent(row.id)}`,
    })),
  };
}
