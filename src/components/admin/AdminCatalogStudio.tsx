"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { AdminProductDrawer } from "@/components/admin/AdminProductDrawer";
import { CloseIcon } from "@/components/ui/icons";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import type { AdminCategoryDTO } from "@/lib/admin/catalog-service";
import type {
  AdminCatalogStudioItemDTO,
  AdminCatalogStudioStatsDTO,
} from "@/lib/admin/catalog-studio-service";
import type { CatalogStatus } from "@/types/database.types";

export interface AdminCatalogStudioProps {
  canWrite: boolean;
  initialCategories: AdminCategoryDTO[];
  initialItems: AdminCatalogStudioItemDTO[];
  initialStats: AdminCatalogStudioStatsDTO;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  filters: {
    q: string;
    status: "all" | CatalogStatus;
    categoryId: string;
  };
}

function buildStudioIdemKey(prefix: string): string {
  return `${prefix}-${globalThis.crypto.randomUUID()}`;
}

export function AdminCatalogStudio({
  canWrite,
  initialCategories,
  initialItems,
  initialStats,
  pagination,
  filters,
}: AdminCatalogStudioProps) {
  const router = useRouter();
  const [items, setItems] = useState<AdminCatalogStudioItemDTO[]>(initialItems);
  const [searchQ, setSearchQ] = useState(filters.q);
  const [statusFilter, setStatusFilter] = useState<"all" | CatalogStatus>(
    filters.status
  );
  const [categoryFilter, setCategoryFilter] = useState(filters.categoryId);
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [drawerProductId, setDrawerProductId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Quick Create Draft state
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newSku, setNewSku] = useState("");
  const [newCategoryId, setNewCategoryId] = useState(
    initialCategories[0]?.id ?? ""
  );
  const [newMrpPaise, setNewMrpPaise] = useState("199900");
  const [newPricePaise, setNewPricePaise] = useState("149900");
  const [newOccasion, setNewOccasion] = useState("");
  const [newSparkleVideoUrl, setNewSparkleVideoUrl] = useState("");
  const [newPhotoFile, setNewPhotoFile] = useState<File | null>(null);

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (lowStockOnly && item.totalAvailableStock > 5) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (categoryFilter && item.categoryId !== categoryFilter) return false;
      if (searchQ.trim()) {
        const token = searchQ.trim().toLowerCase();
        const match =
          item.title.toLowerCase().includes(token) ||
          item.sku.toLowerCase().includes(token) ||
          item.slug.toLowerCase().includes(token);
        if (!match) return false;
      }
      return true;
    });
  }, [items, lowStockOnly, statusFilter, categoryFilter, searchQ]);

  async function handleInlineStockDelta(
    item: AdminCatalogStudioItemDTO,
    delta: number
  ) {
    if (!canWrite || !item.primaryVariantId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/operations/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: item.primaryVariantId,
          deltaQuantity: delta,
          reason: "Catalog Studio grid adjustment",
          idempotencyKey: buildStudioIdemKey(`grid-${item.primaryVariantId}`),
        }),
      });
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to adjust stock.");
        return;
      }
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                totalAvailableStock: Math.max(0, row.totalAvailableStock + delta),
              }
            : row
        )
      );
      setNotice(`Updated stock for ${item.title}.`);
      router.refresh();
    } catch {
      setError("Network error while updating stock.");
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickStatusToggle(item: AdminCatalogStudioItemDTO) {
    if (!canWrite) return;
    const nextStatus: CatalogStatus =
      item.status === "active" ? "draft" : "active";
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/catalog/products/${encodeURIComponent(item.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to update status.");
        return;
      }
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, status: nextStatus } : row
        )
      );
      setNotice(
        `${item.title} set to ${nextStatus === "active" ? "Published" : "Draft"}.`
      );
      router.refresh();
    } catch {
      setError("Network error while toggling publish state.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateDraft(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/catalog/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          slug: newSlug.trim(),
          sku: newSku.trim(),
          categoryId: newCategoryId || null,
          mrpPaise: Number(newMrpPaise),
          pricePaise: Number(newPricePaise),
          occasion: newOccasion.trim() || null,
          sparkleVideoUrl: newSparkleVideoUrl.trim() || null,
          status: "draft",
          claimsApproved: false,
        }),
      });
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        product?: { id?: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to create draft piece.");
        return;
      }

      const createdProductId = json.product?.id;
      let photoWarning: string | null = null;
      if (newPhotoFile && createdProductId) {
        try {
          const signRes = await fetch("/api/media/sign-upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: newPhotoFile.name,
              mimeType: newPhotoFile.type,
              sizeBytes: newPhotoFile.size,
              productId: createdProductId,
            }),
          });
          const signRaw: unknown = await signRes.json();
          const signJson = signRaw as {
            ok?: boolean;
            upload?: {
              apiKey: string;
              timestamp: number;
              folder: string;
              allowedFormats: string;
              signature: string;
              uploadUrl: string;
            };
            error?: { message?: string };
          };
          if (!signRes.ok || !signJson.ok || !signJson.upload) {
            photoWarning = signJson.error?.message ?? "Unable to sign photo upload.";
          } else {
            const form = new FormData();
            form.append("file", newPhotoFile);
            form.append("api_key", signJson.upload.apiKey);
            form.append("timestamp", String(signJson.upload.timestamp));
            form.append("folder", signJson.upload.folder);
            form.append("allowed_formats", signJson.upload.allowedFormats);
            form.append("signature", signJson.upload.signature);

            const uploadRes = await fetch(signJson.upload.uploadUrl, {
              method: "POST",
              body: form,
            });
            if (!uploadRes.ok) {
              photoWarning = "Cloudinary upload failed.";
            } else {
              const uploadedRaw: unknown = await uploadRes.json();
              const uploaded = uploadedRaw as {
                public_id: string;
                secure_url: string;
                width?: number;
                height?: number;
                bytes?: number;
              };
              const attachRes = await fetch(
                `/api/admin/catalog/products/${encodeURIComponent(createdProductId)}/images`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    cloudinaryPublicId: uploaded.public_id,
                    secureUrl: uploaded.secure_url,
                    altText: `${newTitle.trim()} 4:5 studio view`,
                    role: "hero",
                    width: uploaded.width ?? null,
                    height: uploaded.height ?? null,
                    bytes: uploaded.bytes ?? newPhotoFile.size,
                  }),
                }
              );
              const attachRaw: unknown = await attachRes.json();
              const attachJson = attachRaw as { ok?: boolean; error?: { message?: string } };
              if (!attachRes.ok || !attachJson.ok) {
                photoWarning =
                  attachJson.error?.message ?? "Unable to attach uploaded hero photo.";
              }
            }
          }
        } catch {
          photoWarning = "Network error while uploading hero photo.";
        }
      }

      setNewTitle("");
      setNewSlug("");
      setNewSku("");
      setNewOccasion("");
      setNewSparkleVideoUrl("");
      setNewPhotoFile(null);
      setCreateOpen(false);
      if (photoWarning) {
        setError(`Draft jewelry piece created, but hero photo failed: ${photoWarning}`);
      } else {
        setNotice(
          newPhotoFile
            ? "Draft jewelry piece & 4:5 hero photo created."
            : "Draft jewelry piece created."
        );
      }
      router.refresh();
    } catch {
      setError("Network error while creating product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="thrisus-studio-page" data-testid="admin-catalog-studio">
      <div className="thrisus-studio-head">
        <div>
          <p className="thrisus-studio-eyebrow">Merchandising &amp; Inventory</p>
          <h1>Jewelry Catalog &amp; Inventory Studio</h1>
          <p className="thrisus-studio-subtitle">
            High-density SKU stock control, 4:5 Cloudinary media, and imitation
            craft disclosures.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            className="thrisus-studio-primary-btn"
            onClick={() => setCreateOpen((prev) => !prev)}
            data-testid="admin-catalog-new-btn"
          >
            {createOpen ? "Close New Draft" : "+ New Jewelry Piece"}
          </button>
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

      {/* KPI Strip */}
      <section className="thrisus-studio-kpi-grid" aria-label="Catalog KPIs">
        <article className="thrisus-studio-kpi-card">
          <span className="thrisus-studio-kpi-label">Published Items</span>
          <strong className="thrisus-tabular">{initialStats.totalPublished}</strong>
        </article>
        <article className="thrisus-studio-kpi-card">
          <span className="thrisus-studio-kpi-label">Low-Stock Variants</span>
          <strong className="thrisus-tabular">
            {initialStats.lowStockVariants}
          </strong>
        </article>
        <article className="thrisus-studio-kpi-card">
          <span className="thrisus-studio-kpi-label">Out of Stock</span>
          <strong className="thrisus-tabular">
            {initialStats.outOfStockVariants}
          </strong>
        </article>
        <article className="thrisus-studio-kpi-card">
          <span className="thrisus-studio-kpi-label">Draft Pieces</span>
          <strong className="thrisus-tabular">{initialStats.draftItems}</strong>
        </article>
      </section>

      {createOpen && canWrite ? (
        <div
          className="thrisus-studio-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Create new jewelry piece"
          data-testid="admin-create-product-drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setCreateOpen(false);
          }}
        >
          <aside className="thrisus-studio-drawer">
            <div className="thrisus-studio-drawer__head">
              <div>
                <p className="thrisus-studio-eyebrow">New Catalog Piece</p>
                <h2>+ New Jewelry Piece</h2>
              </div>
              <button
                type="button"
                className="thrisus-studio-drawer__close"
                disabled={busy}
                onClick={() => setCreateOpen(false)}
                aria-label="Close new jewelry piece drawer"
              >
                <CloseIcon width={18} height={18} />
              </button>
            </div>

            <div className="thrisus-studio-drawer__body">
              <form className="thrisus-studio-drawer__form" onSubmit={handleCreateDraft}>
                <h3>Core Details &amp; Pricing</h3>
                <div className="thrisus-studio-form-row">
                  <label className="thrisus-studio-field">
                    <span>Product Title</span>
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Royal Kundan Bridal Choker"
                    />
                  </label>
                  <label className="thrisus-studio-field">
                    <span>URL Slug</span>
                    <input
                      type="text"
                      required
                      value={newSlug}
                      onChange={(e) => setNewSlug(e.target.value)}
                      placeholder="royal-kundan-bridal-choker"
                    />
                  </label>
                </div>

                <div className="thrisus-studio-form-row">
                  <label className="thrisus-studio-field">
                    <span>Primary SKU</span>
                    <input
                      type="text"
                      required
                      value={newSku}
                      onChange={(e) => setNewSku(e.target.value)}
                      placeholder="TH-KND-001"
                    />
                  </label>
                  <label className="thrisus-studio-field">
                    <span>Category</span>
                    <select
                      value={newCategoryId}
                      onChange={(e) => setNewCategoryId(e.target.value)}
                    >
                      <option value="">Uncategorized</option>
                      {initialCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="thrisus-studio-form-row">
                  <label className="thrisus-studio-field">
                    <span>MRP (Paise)</span>
                    <input
                      type="number"
                      required
                      min={100}
                      value={newMrpPaise}
                      onChange={(e) => setNewMrpPaise(e.target.value)}
                      placeholder="199900"
                    />
                  </label>
                  <label className="thrisus-studio-field">
                    <span>Selling Price (Paise)</span>
                    <input
                      type="number"
                      required
                      min={100}
                      value={newPricePaise}
                      onChange={(e) => setNewPricePaise(e.target.value)}
                      placeholder="149900"
                    />
                  </label>
                </div>

                <div className="thrisus-studio-form-row">
                  <label className="thrisus-studio-field">
                    <span>Occasion</span>
                    <input
                      type="text"
                      value={newOccasion}
                      onChange={(e) => setNewOccasion(e.target.value)}
                      placeholder="Bridal / Festive"
                    />
                  </label>
                  <label className="thrisus-studio-field">
                    <span>9:16 Sparkle Reel Video URL (Optional)</span>
                    <input
                      type="url"
                      value={newSparkleVideoUrl}
                      onChange={(e) => setNewSparkleVideoUrl(e.target.value)}
                      placeholder="https://res.cloudinary.com/.../sparkle.mp4"
                    />
                  </label>
                </div>

                <label className="thrisus-studio-field">
                  <span>4:5 Studio Hero Photo (Optional — Signed Cloudinary Upload)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(e) => setNewPhotoFile(e.target.files?.[0] ?? null)}
                  />
                  {newPhotoFile ? (
                    <small className="thrisus-studio-cell-sub">
                      Selected: {newPhotoFile.name} ({Math.round(newPhotoFile.size / 1024)} KB)
                    </small>
                  ) : null}
                </label>

                <div className="thrisus-studio-drawer__head-actions">
                  <button
                    type="button"
                    disabled={busy}
                    className="thrisus-studio-outline-btn"
                    onClick={() => setCreateOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="thrisus-studio-primary-btn"
                  >
                    {busy ? "Creating..." : "Create Draft Piece"}
                  </button>
                </div>
              </form>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Search & Filter Bar */}
      <section className="thrisus-studio-panel">
        <div className="thrisus-studio-filters">
          <input
            type="search"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search title, SKU, or slug..."
            aria-label="Search catalog"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {initialCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | CatalogStatus)
            }
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
          <button
            type="button"
            aria-pressed={lowStockOnly}
            onClick={() => setLowStockOnly((prev) => !prev)}
            className={`thrisus-studio-filter-pill${
              lowStockOnly ? " thrisus-studio-filter-pill--active" : ""
            }`}
          >
            Low Stock Only (&le; 5)
          </button>
        </div>

        {visibleItems.length === 0 ? (
          <p className="thrisus-studio-empty">
            No jewelry pieces match the selected filters (page {pagination.page} of{" "}
            {Math.max(1, pagination.totalPages)}).
          </p>
        ) : (
          <div className="thrisus-studio-table-wrap">
            <table className="thrisus-studio-table">
              <thead>
                <tr>
                  <th>Piece</th>
                  <th>SKUs</th>
                  <th>Price Range</th>
                  <th>Available Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="thrisus-studio-piece-cell">
                        <div className="thrisus-studio-thumb-wrap">
                          <Image
                            src={item.thumbnailUrl}
                            alt={item.title}
                            width={48}
                            height={60}
                            className="thrisus-studio-thumb"
                          />
                        </div>
                        <div>
                          <strong>{item.title}</strong>
                          <div className="thrisus-studio-sub">
                            <code>{item.sku}</code> •{" "}
                            {item.categoryName ?? "Uncategorized"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="thrisus-tabular">{item.skuCount}</td>
                    <td className="thrisus-tabular">
                      {item.minPricePaise === item.maxPricePaise
                        ? formatInrFromPaise(item.minPricePaise)
                        : `${formatInrFromPaise(
                            item.minPricePaise
                          )} – ${formatInrFromPaise(item.maxPricePaise)}`}
                    </td>
                    <td>
                      <div className="thrisus-studio-stock-stepper">
                        <button
                          type="button"
                          disabled={
                            !canWrite ||
                            busy ||
                            !item.primaryVariantId ||
                            item.totalAvailableStock <= 0
                          }
                          aria-label={`Decrease stock for ${item.title}`}
                          onClick={() => void handleInlineStockDelta(item, -1)}
                        >
                          −
                        </button>
                        <strong className="thrisus-tabular">
                          {item.totalAvailableStock}
                        </strong>
                        <button
                          type="button"
                          disabled={!canWrite || busy || !item.primaryVariantId}
                          aria-label={`Increase stock for ${item.title}`}
                          onClick={() => void handleInlineStockDelta(item, 1)}
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={!canWrite || busy}
                        onClick={() => void handleQuickStatusToggle(item)}
                        className={`thrisus-studio-status-pill thrisus-studio-status-pill--${item.status}`}
                      >
                        {item.status === "active"
                          ? "Published"
                          : item.status === "draft"
                          ? "Draft"
                          : "Archived"}
                      </button>
                    </td>
                    <td>
                      <div className="thrisus-studio-row-actions">
                        <button
                          type="button"
                          className="thrisus-studio-outline-btn"
                          onClick={() => setDrawerProductId(item.id)}
                        >
                          Studio Drawer
                        </button>
                        <Link
                          href={`/admin/catalog/${encodeURIComponent(item.id)}`}
                          className="smoke-action-link"
                        >
                          Full Page
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {drawerProductId ? (
        <AdminProductDrawer
          productId={drawerProductId}
          categories={initialCategories}
          canWrite={canWrite}
          onClose={() => setDrawerProductId(null)}
          onSaved={() => router.refresh()}
        />
      ) : null}
    </div>
  );
}
