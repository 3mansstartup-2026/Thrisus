import type { StaffRole } from "@/types/database.types";

export const STAFF_ROLES = [
  "owner",
  "catalog_manager",
  "fulfillment",
  "support",
  "digital_marketing",
] as const;

export type AdminPermission =
  | "admin_access"
  | "manage_staff"
  | "catalog_read"
  | "catalog_write"
  | "inventory_adjust"
  | "orders_read"
  | "orders_fulfill"
  | "orders_refund_cancel"
  | "promotions_write"
  | "reviews_moderate"
  | "audit_read_own"
  | "audit_read_all";

/**
 * Baseline permission matrix derived from THRISUS_ECOMMERCE_DELIVERY_PLAN.md §6A.
 * Any elevation beyond this baseline requires explicit client approval.
 */
export const ROLE_PERMISSION_MATRIX: Record<
  StaffRole,
  readonly AdminPermission[]
> = {
  owner: [
    "admin_access",
    "manage_staff",
    "catalog_read",
    "catalog_write",
    "inventory_adjust",
    "orders_read",
    "orders_fulfill",
    "orders_refund_cancel",
    "promotions_write",
    "reviews_moderate",
    "audit_read_own",
    "audit_read_all",
  ],
  catalog_manager: [
    "admin_access",
    "catalog_read",
    "catalog_write",
    "inventory_adjust",
    "orders_read",
    "promotions_write",
    "reviews_moderate",
    "audit_read_own",
  ],
  fulfillment: [
    "admin_access",
    "catalog_read",
    "inventory_adjust",
    "orders_read",
    "orders_fulfill",
    "audit_read_own",
  ],
  support: [
    "admin_access",
    "catalog_read",
    "orders_read",
    "reviews_moderate",
    "audit_read_own",
  ],
  digital_marketing: [
    "admin_access",
    "catalog_read",
    "catalog_write",
    "promotions_write",
    "reviews_moderate",
    "audit_read_own",
  ],
};

export const ROLE_LABELS: Record<StaffRole, string> = {
  owner: "Owner",
  catalog_manager: "Catalog Manager",
  fulfillment: "Fulfillment",
  support: "Support",
  digital_marketing: "Digital Marketing",
};

export function hasAdminPermission(
  staffRole: StaffRole | null | undefined,
  permission: AdminPermission
): boolean {
  if (!staffRole) {
    return false;
  }
  const allowed = ROLE_PERMISSION_MATRIX[staffRole];
  return Boolean(allowed && allowed.includes(permission));
}

export function getAllowedPermissions(
  staffRole: StaffRole | null | undefined
): readonly AdminPermission[] {
  if (!staffRole) {
    return [];
  }
  return ROLE_PERMISSION_MATRIX[staffRole] ?? [];
}
