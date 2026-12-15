import "server-only";
import { z } from "zod";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import { AdminCatalogError } from "@/lib/admin/catalog-service";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { syncShipmentTracking } from "@/lib/shipping/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { WebhookProcessingStatus } from "@/types/database.types";

export interface AdminWebhookEventDTO {
  id: string;
  provider: string;
  eventType: string;
  providerEventId: string;
  processingStatus: WebhookProcessingStatus;
  attemptCount: number;
  safeErrorCode: string | null;
  orderId: string | null;
  shipmentId: string | null;
  receivedAt: string;
  processedAt: string | null;
}

function getSafeAdminClient() {
  if (!hasPublicSupabaseEnv()) return null;
  try {
    return createSupabaseAdminClient();
  } catch {
    return null;
  }
}

export async function listWebhookEventsForOwner(
  session: AuthorizedAdminSession,
  limit = 40
): Promise<AdminWebhookEventDTO[]> {
  if (!hasAdminPermission(session.staffRole, "manage_staff")) {
    return [];
  }

  const supabase = getSafeAdminClient();
  if (!supabase) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from("webhook_events")
      .select(
        "id, provider, event_type, provider_event_id, processing_status, attempt_count, safe_error_code, order_id, shipment_id, received_at, processed_at"
      )
      .order("received_at", { ascending: false })
      .limit(Math.max(1, Math.min(100, limit)));

    if (error || !data) {
      return [];
    }

    return data.map((row) => ({
      id: row.id,
      provider: row.provider,
      eventType: row.event_type,
      providerEventId: row.provider_event_id,
      processingStatus: row.processing_status,
      attemptCount: row.attempt_count,
      safeErrorCode: row.safe_error_code,
      orderId: row.order_id,
      shipmentId: row.shipment_id,
      receivedAt: row.received_at,
      processedAt: row.processed_at,
    }));
  } catch {
    return [];
  }
}

export async function retryWebhookEventForOwner(
  session: AuthorizedAdminSession,
  eventId: string,
  requestId: string
): Promise<AdminWebhookEventDTO> {
  if (!hasAdminPermission(session.staffRole, "manage_staff")) {
    throw new AdminCatalogError(
      "FORBIDDEN",
      "Only owner role may replay webhook events."
    );
  }

  const parsedId = z.string().uuid().safeParse(eventId);
  if (!parsedId.success) {
    throw new AdminCatalogError("VALIDATION_ERROR", "Invalid webhook event ID.");
  }

  const supabase = getSafeAdminClient();
  if (!supabase) {
    throw new AdminCatalogError("UNAVAILABLE", "Supabase admin client unavailable.");
  }

  const { data: existing, error: readError } = await supabase
    .from("webhook_events")
    .select(
      "id, provider, event_type, provider_event_id, provider_order_id, provider_payment_id, processing_status, attempt_count, safe_error_code, order_id, shipment_id, received_at, processed_at"
    )
    .eq("id", parsedId.data)
    .maybeSingle();

  if (readError || !existing) {
    throw new AdminCatalogError("NOT_FOUND", "Webhook event not found.");
  }

  let nextStatus: WebhookProcessingStatus = existing.processing_status;
  let nextErrorCode: string | null = existing.safe_error_code;

  if (existing.provider === "shiprocket" && existing.shipment_id) {
    try {
      await syncShipmentTracking({
        session,
        shipmentId: existing.shipment_id,
        rawInput: {},
        requestId,
      });
      nextStatus = "processed";
      nextErrorCode = null;
    } catch {
      nextStatus = "failed";
      nextErrorCode = "REPLAY_SHIPROCKET_SYNC_FAILED";
    }
  } else if (existing.provider === "razorpay" && existing.order_id) {
    const outcome =
      existing.event_type.includes("captured") || existing.event_type.includes("paid")
        ? "captured"
        : existing.event_type.includes("authorized")
        ? "authorized"
        : existing.event_type.includes("failed")
        ? "failed"
        : null;

    if (outcome) {
      const { data: orderRow } = await supabase
        .from("orders")
        .select("total_paise, currency")
        .eq("id", existing.order_id)
        .maybeSingle();

      if (!orderRow) {
        nextStatus = "failed";
        nextErrorCode = "REPLAY_ORDER_NOT_FOUND";
      } else {
        const { error: rpcError } = await supabase.rpc(
          "apply_payment_outcome_atomic",
          {
            p_amount_paise: orderRow.total_paise,
            p_currency: orderRow.currency,
            p_order_id: existing.order_id,
            p_outcome: outcome,
            p_provider_order_id:
              existing.provider_order_id ?? existing.provider_event_id,
            p_provider_payment_id:
              existing.provider_payment_id ?? existing.provider_event_id,
            p_signature_verified: true,
            p_source: "webhook_replay",
          }
        );
        if (rpcError) {
          nextStatus = "failed";
          nextErrorCode = "REPLAY_PAYMENT_RPC_FAILED";
        } else {
          nextStatus = "processed";
          nextErrorCode = null;
        }
      }
    } else {
      nextStatus = "ignored_duplicate";
      nextErrorCode = null;
    }
  } else {
    nextStatus =
      existing.processing_status === "failed"
        ? "ignored_duplicate"
        : existing.processing_status;
    nextErrorCode = null;
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error: updateError } = await supabase
    .from("webhook_events")
    .update({
      attempt_count: existing.attempt_count + 1,
      processing_status: nextStatus,
      safe_error_code: nextErrorCode,
      processed_at: nowIso,
    })
    .eq("id", existing.id)
    .select(
      "id, provider, event_type, provider_event_id, provider_order_id, provider_payment_id, processing_status, attempt_count, safe_error_code, order_id, shipment_id, received_at, processed_at"
    )
    .single();

  if (updateError || !updated) {
    throw new AdminCatalogError("UNAVAILABLE", "Unable to update webhook replay status.");
  }

  await recordAdminAuditEvent({
    session,
    action: "webhook.replayed",
    targetType: "webhook_events",
    targetId: updated.id,
    summary: {
      provider: updated.provider,
      eventType: updated.event_type,
      processingStatus: updated.processing_status,
      attemptCount: updated.attempt_count,
    },
  });

  return {
    id: updated.id,
    provider: updated.provider,
    eventType: updated.event_type,
    providerEventId: updated.provider_event_id,
    processingStatus: updated.processing_status,
    attemptCount: updated.attempt_count,
    safeErrorCode: updated.safe_error_code,
    orderId: updated.order_id,
    shipmentId: updated.shipment_id,
    receivedAt: updated.received_at,
    processedAt: updated.processed_at,
  };
}
