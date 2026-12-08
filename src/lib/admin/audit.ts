import "server-only";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AuditLogRow, StaffRole } from "@/types/database.types";
import type { AuthorizedAdminSession } from "./guards";
import { redactAuditSummary } from "./redaction";

export interface AuditEventDTO {
  id: string;
  actorUserId: string | null;
  actorRole: StaffRole | null;
  action: string;
  targetType: string;
  targetId: string | null;
  requestId: string;
  summary: Record<string, unknown>;
  createdAt: string;
}

function mapAuditRow(row: AuditLogRow): AuditEventDTO {
  const safeSummary =
    row.summary && typeof row.summary === "object" && !Array.isArray(row.summary)
      ? redactAuditSummary(row.summary as Record<string, unknown>)
      : {};

  return {
    id: row.id,
    actorUserId: row.actor_user_id,
    actorRole: row.actor_role,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    requestId: row.request_id,
    summary: safeSummary,
    createdAt: row.created_at,
  };
}

export async function recordAdminAuditEvent(params: {
  session: AuthorizedAdminSession;
  action: string;
  targetType: string;
  targetId?: string | null;
  requestId?: string;
  summary?: Record<string, unknown>;
}): Promise<void> {
  if (!hasPublicSupabaseEnv()) {
    return;
  }

  const supabase = await createSupabaseServerClient();
  const safeSummary = redactAuditSummary(params.summary);

  const { error } = await supabase.from("audit_log").insert({
    actor_user_id: params.session.user.id,
    actor_role: params.session.staffRole,
    action: params.action,
    target_type: params.targetType,
    target_id: params.targetId ?? null,
    request_id: params.requestId ?? crypto.randomUUID(),
    summary: safeSummary,
  });

  if (error) {
    throw new Error("Unable to record audit event.");
  }
}

export async function listAuditEventsForStaff(
  limit = 25
): Promise<AuditEventDTO[]> {
  if (!hasPublicSupabaseEnv()) {
    return [];
  }

  const boundedLimit = Math.max(1, Math.min(limit, 50));
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("audit_log")
    .select(
      "id, actor_user_id, actor_role, action, target_type, target_id, request_id, summary, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(boundedLimit);

  if (error) {
    throw new Error("Unable to load audit log.");
  }

  return (data ?? []).map(mapAuditRow);
}
