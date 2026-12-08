import type { StaffMemberRow, StaffRole } from "@/types/database.types";

/**
 * Evaluates whether a server-fetched staff_members row satisfies the required roles.
 * Never reads auth user_metadata; fails closed for inactive or missing memberships.
 */
export function resolveActiveStaffRole(
  membership: Pick<StaffMemberRow, "role" | "active"> | null | undefined
): StaffRole | null {
  if (!membership || membership.active !== true) {
    return null;
  }
  return membership.role;
}

export function isStaffRoleAuthorized(
  membership: Pick<StaffMemberRow, "role" | "active"> | null | undefined,
  allowedRoles?: readonly StaffRole[]
): boolean {
  const activeRole = resolveActiveStaffRole(membership);
  if (!activeRole) {
    return false;
  }
  if (!allowedRoles || allowedRoles.length === 0) {
    return true;
  }
  return allowedRoles.includes(activeRole);
}
