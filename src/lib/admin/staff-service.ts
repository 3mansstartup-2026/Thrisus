import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { StaffRole } from "@/types/database.types";
import { recordAdminAuditEvent } from "./audit";
import type { AuthorizedAdminSession } from "./guards";
import { hasAdminPermission } from "./permissions";
import { staffProvisionSchema, type StaffProvisionInput } from "./schemas";

export interface StaffMemberSummaryDTO {
  userId: string;
  displayName: string;
  role: StaffRole;
  active: boolean;
  assignedBy: string | null;
  updatedAt: string;
}

export class StaffProvisioningError extends Error {
  constructor(
    public readonly code:
      | "FORBIDDEN"
      | "USER_NOT_FOUND"
      | "SELF_LOCKOUT"
      | "UNAVAILABLE",
    message: string
  ) {
    super(message);
    this.name = "StaffProvisioningError";
  }
}

export async function listStaffMembersForOwner(
  session: AuthorizedAdminSession
): Promise<StaffMemberSummaryDTO[]> {
  if (!hasAdminPermission(session.staffRole, "manage_staff")) {
    throw new StaffProvisioningError(
      "FORBIDDEN",
      "Owner role is required to view staff memberships."
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: rows, error } = await supabase
    .from("staff_members")
    .select("user_id, role, active, assigned_by, updated_at")
    .order("updated_at", { ascending: false });

  if (error) {
    throw new StaffProvisioningError(
      "UNAVAILABLE",
      "Unable to load staff memberships."
    );
  }

  const staffRows = rows ?? [];
  if (staffRows.length === 0) {
    return [];
  }

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in(
      "id",
      staffRows.map((row) => row.user_id)
    );

  const nameById = new Map(
    (profiles ?? []).map((p) => [p.id, p.display_name])
  );

  return staffRows.map((row) => ({
    userId: row.user_id,
    displayName: nameById.get(row.user_id) ?? "Staff Account",
    role: row.role,
    active: row.active,
    assignedBy: row.assigned_by,
    updatedAt: row.updated_at,
  }));
}

async function resolveExistingUserIdByIdentifier(
  identifier: string
): Promise<string> {
  const admin = createSupabaseAdminClient();
  const isUuid = z.string().uuid().safeParse(identifier).success;

  if (isUuid) {
    const { data, error } = await admin.auth.admin.getUserById(identifier);
    if (error || !data.user) {
      throw new StaffProvisioningError(
        "USER_NOT_FOUND",
        "No existing account matched that user ID."
      );
    }
    return data.user.id;
  }

  // Lookup by email via Supabase Admin Auth API (never creates public staff signup)
  const targetEmail = identifier.toLowerCase();
  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (error) {
    throw new StaffProvisioningError(
      "UNAVAILABLE",
      "Unable to verify target account."
    );
  }

  const matched = data.users.find(
    (u) => u.email?.toLowerCase() === targetEmail
  );
  if (!matched) {
    throw new StaffProvisioningError(
      "USER_NOT_FOUND",
      "No existing account matched that email. Staff accounts must be provisioned from an existing invited user."
    );
  }

  return matched.id;
}

export async function provisionOrUpdateStaffMember(
  session: AuthorizedAdminSession,
  rawInput: StaffProvisionInput,
  requestId?: string
): Promise<StaffMemberSummaryDTO> {
  if (!hasAdminPermission(session.staffRole, "manage_staff")) {
    throw new StaffProvisioningError(
      "FORBIDDEN",
      "Owner role is required to manage staff memberships."
    );
  }

  const input = staffProvisionSchema.parse(rawInput);
  const targetUserId = await resolveExistingUserIdByIdentifier(input.identifier);

  if (
    targetUserId === session.user.id &&
    (!input.active || input.role !== "owner")
  ) {
    throw new StaffProvisioningError(
      "SELF_LOCKOUT",
      "You cannot demote or deactivate your own active Owner membership."
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: upserted, error } = await admin
    .from("staff_members")
    .upsert(
      {
        user_id: targetUserId,
        role: input.role,
        active: input.active,
        assigned_by: session.user.id,
      },
      { onConflict: "user_id" }
    )
    .select("user_id, role, active, assigned_by, updated_at")
    .single();

  if (error || !upserted) {
    throw new StaffProvisioningError(
      "UNAVAILABLE",
      "Unable to save staff membership."
    );
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("display_name")
    .eq("id", targetUserId)
    .maybeSingle();

  await recordAdminAuditEvent({
    session,
    action: "staff.membership_upserted",
    targetType: "staff_members",
    targetId: targetUserId,
    requestId,
    summary: {
      assignedRole: upserted.role,
      active: upserted.active,
    },
  });

  return {
    userId: upserted.user_id,
    displayName: profile?.display_name ?? "Staff Account",
    role: upserted.role,
    active: upserted.active,
    assignedBy: upserted.assigned_by,
    updatedAt: upserted.updated_at,
  };
}
