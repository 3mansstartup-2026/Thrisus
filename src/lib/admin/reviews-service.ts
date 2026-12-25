import "server-only";
import { z } from "zod";
import { recordAdminAuditEvent } from "@/lib/admin/audit";
import { AdminCatalogError } from "@/lib/admin/catalog-service";
import type { AuthorizedAdminSession } from "@/lib/admin/guards";
import { hasAdminPermission } from "@/lib/admin/permissions";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type ReviewModerationState = "pending" | "published" | "rejected";

export interface AdminReviewItemDTO {
  id: string;
  productId: string;
  productTitle: string;
  productSlug: string;
  authorDisplayName: string;
  rating: number;
  title: string | null;
  body: string;
  verifiedPurchase: boolean;
  moderationState: ReviewModerationState;
  isFeatured: boolean;
  moderationNotes: string | null;
  moderatedAt: string | null;
  createdAt: string;
}

const moderateReviewPayloadSchema = z
  .object({
    moderationState: z.enum(["pending", "published", "approved", "rejected"]).optional(),
    isFeatured: z.boolean().optional(),
    moderationNotes: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .refine(
    (val) =>
      val.moderationState !== undefined ||
      val.isFeatured !== undefined ||
      val.moderationNotes !== undefined,
    { message: "Provide moderationState, isFeatured, or moderationNotes." }
  );

function getSafeAdminClient() {
  if (!hasPublicSupabaseEnv()) return null;
  try {
    return createSupabaseAdminClient();
  } catch {
    return null;
  }
}

/**
 * Maps DB moderation_state ('pending' | 'approved' | 'rejected') to the
 * Admin Reviews UI state ('pending' | 'published' | 'rejected').
 */
function normalizeModerationState(value: string): ReviewModerationState {
  if (value === "approved" || value === "published") {
    return "published";
  }
  if (value === "rejected") {
    return "rejected";
  }
  return "pending";
}

function toDbModerationState(
  value: "pending" | "published" | "approved" | "rejected"
): "pending" | "approved" | "rejected" {
  return value === "published" || value === "approved" ? "approved" : value;
}

export async function listAdminReviewsForModeration(
  session: AuthorizedAdminSession
): Promise<{ reviews: AdminReviewItemDTO[]; isPreviewMode: boolean }> {
  if (!hasAdminPermission(session.staffRole, "reviews_moderate")) {
    throw new AdminCatalogError("FORBIDDEN", "Insufficient permissions to view reviews.");
  }

  const supabase = getSafeAdminClient();
  if (!supabase) {
    return { reviews: [], isPreviewMode: true };
  }

  try {
    const { data: rows, error } = await supabase
      .from("reviews")
      .select(
        "id, product_id, author_display_name, rating, title, body, verified_purchase, moderation_state, is_featured, moderation_notes, moderated_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(120);

    if (error || !rows) {
      return { reviews: [], isPreviewMode: false };
    }

    const productIds = Array.from(new Set(rows.map((r) => r.product_id)));
    const productMap = new Map<string, { title: string; slug: string }>();
    if (productIds.length > 0) {
      const { data: products } = await supabase
        .from("products")
        .select("id, title, slug")
        .in("id", productIds);

      for (const p of products ?? []) {
        productMap.set(p.id, { title: p.title, slug: p.slug });
      }
    }

    const reviews: AdminReviewItemDTO[] = rows.map((row) => {
      const prod = productMap.get(row.product_id);
      return {
        id: row.id,
        productId: row.product_id,
        productTitle: prod?.title ?? "Jewelry Piece",
        productSlug: prod?.slug ?? "",
        authorDisplayName: row.author_display_name,
        rating: row.rating,
        title: row.title,
        body: row.body,
        verifiedPurchase: row.verified_purchase,
        moderationState: normalizeModerationState(row.moderation_state),
        isFeatured: Boolean(row.is_featured),
        moderationNotes: row.moderation_notes,
        moderatedAt: row.moderated_at,
        createdAt: row.created_at,
      };
    });

    return { reviews, isPreviewMode: false };
  } catch {
    return { reviews: [], isPreviewMode: false };
  }
}

export async function moderateAdminReview(
  session: AuthorizedAdminSession,
  reviewId: string,
  rawBody: unknown
): Promise<AdminReviewItemDTO> {
  if (!hasAdminPermission(session.staffRole, "reviews_moderate")) {
    throw new AdminCatalogError("FORBIDDEN", "Insufficient permissions to moderate reviews.");
  }

  const parsedId = z.string().uuid().safeParse(reviewId);
  if (!parsedId.success) {
    throw new AdminCatalogError("VALIDATION_ERROR", "Invalid review ID.");
  }

  const parsed = moderateReviewPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AdminCatalogError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid moderation payload."
    );
  }

  const supabase = getSafeAdminClient();
  if (!supabase) {
    throw new AdminCatalogError("UNAVAILABLE", "Supabase admin client is unavailable.");
  }

  const updatePayload: {
    moderation_state?: string;
    is_featured?: boolean;
    moderation_notes?: string | null;
    moderated_by: string;
    moderated_at: string;
  } = {
    moderated_by: session.user.id,
    moderated_at: new Date().toISOString(),
  };

  if (parsed.data.moderationState !== undefined) {
    updatePayload.moderation_state = toDbModerationState(parsed.data.moderationState);
  }
  if (parsed.data.isFeatured !== undefined) {
    updatePayload.is_featured = parsed.data.isFeatured;
  }
  if (parsed.data.moderationNotes !== undefined) {
    updatePayload.moderation_notes = parsed.data.moderationNotes;
  }

  const { data: updated, error } = await supabase
    .from("reviews")
    .update(updatePayload)
    .eq("id", parsedId.data)
    .select(
      "id, product_id, author_display_name, rating, title, body, verified_purchase, moderation_state, is_featured, moderation_notes, moderated_at, created_at"
    )
    .maybeSingle();

  if (error) {
    if (error.code === "23514") {
      throw new AdminCatalogError(
        "VALIDATION_ERROR",
        "Invalid review moderation status."
      );
    }
    throw new AdminCatalogError("UNAVAILABLE", "Unable to update review right now.");
  }
  if (!updated) {
    throw new AdminCatalogError("NOT_FOUND", "Review not found.");
  }

  await recordAdminAuditEvent({
    session,
    action: "review.moderated",
    targetType: "reviews",
    targetId: updated.id,
    summary: {
      moderationState: updated.moderation_state,
      isFeatured: updated.is_featured,
    },
  });

  const { data: prod } = await supabase
    .from("products")
    .select("title, slug")
    .eq("id", updated.product_id)
    .maybeSingle();

  return {
    id: updated.id,
    productId: updated.product_id,
    productTitle: prod?.title ?? "Jewelry Piece",
    productSlug: prod?.slug ?? "",
    authorDisplayName: updated.author_display_name,
    rating: updated.rating,
    title: updated.title,
    body: updated.body,
    verifiedPurchase: updated.verified_purchase,
    moderationState: normalizeModerationState(updated.moderation_state),
    isFeatured: Boolean(updated.is_featured),
    moderationNotes: updated.moderation_notes,
    moderatedAt: updated.moderated_at,
    createdAt: updated.created_at,
  };
}
