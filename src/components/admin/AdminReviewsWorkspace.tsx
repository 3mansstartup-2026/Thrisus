"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type {
  AdminReviewItemDTO,
  ReviewModerationState,
} from "@/lib/admin/reviews-service";

export interface AdminReviewsWorkspaceProps {
  initialReviews: AdminReviewItemDTO[];
  isPreviewMode: boolean;
}

const STATE_BADGE_TONE: Record<ReviewModerationState, string> = {
  pending: "warning",
  published: "success",
  rejected: "danger",
};

export function AdminReviewsWorkspace({
  initialReviews,
  isPreviewMode,
}: AdminReviewsWorkspaceProps) {
  const [reviews, setReviews] = useState<AdminReviewItemDTO[]>(initialReviews);
  const [stateFilter, setStateFilter] = useState<"all" | ReviewModerationState>("all");
  const [ratingFilter, setRatingFilter] = useState<"all" | string>("all");
  const [searchQ, setSearchQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const stats = useMemo(() => {
    let pending = 0;
    let published = 0;
    let featured = 0;
    for (const r of reviews) {
      if (r.moderationState === "pending") pending += 1;
      if (r.moderationState === "published") published += 1;
      if (r.isFeatured) featured += 1;
    }
    return { total: reviews.length, pending, published, featured };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const token = searchQ.trim().toLowerCase();
    return reviews.filter((r) => {
      if (stateFilter !== "all" && r.moderationState !== stateFilter) return false;
      if (ratingFilter !== "all" && String(r.rating) !== ratingFilter) return false;
      if (token) {
        const match =
          r.productTitle.toLowerCase().includes(token) ||
          r.authorDisplayName.toLowerCase().includes(token) ||
          r.body.toLowerCase().includes(token);
        if (!match) return false;
      }
      return true;
    });
  }, [reviews, stateFilter, ratingFilter, searchQ]);

  async function updateReview(
    reviewId: string,
    patch: { moderationState?: ReviewModerationState; isFeatured?: boolean }
  ) {
    setBusyId(reviewId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        review?: AdminReviewItemDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.review) {
        setError(json.error?.message ?? "Unable to update review.");
        return;
      }
      setReviews((prev) =>
        prev.map((item) => (item.id === reviewId ? json.review! : item))
      );
      setNotice("Review moderation updated & logged to audit_log.");
    } catch {
      setError("Network error while moderating review.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="thrisus-studio-page" data-testid="admin-reviews-workspace">
      <div className="thrisus-studio-head">
        <div>
          <p className="thrisus-studio-eyebrow">Social Proof &amp; UGC</p>
          <h1>Verified Buyer Reviews Moderation Desk</h1>
          <p className="thrisus-studio-subtitle">
            Approve verified buyer reviews, feature top bridal &amp; festive stories,
            and keep storefront testimonials authentic.
          </p>
        </div>
        {isPreviewMode ? (
          <span className="smoke-badge">Offline / Preview Mode</span>
        ) : null}
      </div>

      {error ? (
        <p className="auth-alert auth-alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="auth-alert auth-alert-success" role="status">
          {notice}
        </p>
      ) : null}

      <section className="thrisus-studio-kpi-grid" aria-label="Review KPIs">
        <article className="thrisus-studio-kpi-card">
          <span className="thrisus-studio-kpi-label">Total Reviews</span>
          <strong className="thrisus-tabular">{stats.total}</strong>
        </article>
        <article className="thrisus-studio-kpi-card">
          <span className="thrisus-studio-kpi-label">Pending Queue</span>
          <strong className="thrisus-tabular">{stats.pending}</strong>
        </article>
        <article className="thrisus-studio-kpi-card">
          <span className="thrisus-studio-kpi-label">Published Live</span>
          <strong className="thrisus-tabular">{stats.published}</strong>
        </article>
        <article className="thrisus-studio-kpi-card">
          <span className="thrisus-studio-kpi-label">Featured UGC</span>
          <strong className="thrisus-tabular">{stats.featured}</strong>
        </article>
      </section>

      <section className="thrisus-studio-panel">
        <div className="thrisus-studio-filters">
          <input
            type="search"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search reviewer, product, or comment..."
            aria-label="Search reviews"
          />
          <select
            value={stateFilter}
            onChange={(e) =>
              setStateFilter(e.target.value as "all" | ReviewModerationState)
            }
            aria-label="Filter by moderation state"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending Moderation</option>
            <option value="published">Published</option>
            <option value="rejected">Hidden / Rejected</option>
          </select>
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            aria-label="Filter by star rating"
          >
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>

        {filteredReviews.length === 0 ? (
          <p className="thrisus-studio-empty">
            No buyer reviews matched the selected filters.
          </p>
        ) : (
          <div className="thrisus-studio-table-wrap">
            <table className="thrisus-studio-table">
              <thead>
                <tr>
                  <th>Reviewer &amp; Piece</th>
                  <th>Rating &amp; Review</th>
                  <th>Status</th>
                  <th>Moderation Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredReviews.map((review) => (
                  <tr key={review.id} data-testid={`admin-review-row-${review.id}`}>
                    <td>
                      <strong>{review.authorDisplayName}</strong>
                      <div className="thrisus-studio-cell-sub">
                        {review.verifiedPurchase ? "Verified Buyer ✓" : "Guest Review"}
                      </div>
                      {review.productSlug ? (
                        <Link
                          href={`/products/${encodeURIComponent(review.productSlug)}`}
                          className="thrisus-studio-cell-sub"
                        >
                          {review.productTitle} ↗
                        </Link>
                      ) : (
                        <div className="thrisus-studio-cell-sub">
                          {review.productTitle}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>{"★".repeat(Math.max(1, Math.min(5, review.rating)))}</strong>{" "}
                      {review.title ? <span>— {review.title}</span> : null}
                      <p style={{ margin: "0.25rem 0 0", maxWidth: "420px" }}>
                        {review.body}
                      </p>
                    </td>
                    <td>
                      <span
                        className={`thrisus-status-badge thrisus-status-badge--${
                          STATE_BADGE_TONE[review.moderationState]
                        }`}
                      >
                        {review.moderationState}
                      </span>
                      {review.isFeatured ? (
                        <span
                          className="thrisus-studio-reel-pill"
                          style={{ marginLeft: "0.35rem" }}
                        >
                          ★ Featured
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <div className="thrisus-studio-drawer__head-actions">
                        <button
                          type="button"
                          disabled={busyId === review.id || review.moderationState === "published"}
                          className="thrisus-studio-primary-btn"
                          onClick={() =>
                            void updateReview(review.id, { moderationState: "published" })
                          }
                        >
                          Approve / Publish
                        </button>
                        <button
                          type="button"
                          disabled={busyId === review.id || review.moderationState === "rejected"}
                          className="thrisus-studio-outline-btn"
                          onClick={() =>
                            void updateReview(review.id, { moderationState: "rejected" })
                          }
                        >
                          Hide / Reject
                        </button>
                        <button
                          type="button"
                          disabled={busyId === review.id}
                          className="thrisus-studio-outline-btn"
                          onClick={() =>
                            void updateReview(review.id, {
                              isFeatured: !review.isFeatured,
                            })
                          }
                        >
                          {review.isFeatured ? "Unfeature" : "★ Feature"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
