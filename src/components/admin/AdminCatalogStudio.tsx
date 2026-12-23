"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useMemo,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import type {
  ActiveReservationEntryDTO,
  StockMovementEntryDTO,
} from "@/app/api/admin/catalog/movements/route";
import { AdminProductDrawer } from "@/components/admin/AdminProductDrawer";
import { CloseIcon } from "@/components/ui/icons";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import type { AdminCategoryDTO } from "@/lib/admin/catalog-service";
import type {
  AdminCatalogStudioItemDTO,
  AdminCatalogStudioStatsDTO,
} from "@/lib/admin/catalog-studio-service";
import { extractAdminJewelryCutoutFile } from "@/lib/media/admin-cutout-extractor";
import { uploadFileToCloudinary } from "@/lib/media/client-upload";
import type { CatalogStatus, ProductOccasion } from "@/types/database.types";

interface QueuedStudioPhoto {
  id: string;
  file: File;
  previewUrl: string;
  altText: string;
  isHero: boolean;
}

function slugifyTitle(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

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
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerMovements, setLedgerMovements] = useState<StockMovementEntryDTO[]>([]);
  const [ledgerReservations, setLedgerReservations] = useState<ActiveReservationEntryDTO[]>([]);
  const [ledgerSkuFilter, setLedgerSkuFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authExpired, setAuthExpired] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Create New Jewelry Piece state
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [newSku, setNewSku] = useState("");
  const [newCategoryId, setNewCategoryId] = useState(
    initialCategories[0]?.id ?? ""
  );
  const [newOccasion, setNewOccasion] = useState<"" | ProductOccasion>("");
  const [newInitialStock, setNewInitialStock] = useState("10");
  const [newStatus, setNewStatus] = useState<"draft" | "active">("draft");
  const [newMrpRupees, setNewMrpRupees] = useState("1999");
  const [newPriceRupees, setNewPriceRupees] = useState("1499");
  const [newWeightGrams, setNewWeightGrams] = useState("");
  const [newDimensionsText, setNewDimensionsText] = useState("");
  const [newPlatingDisclosure, setNewPlatingDisclosure] = useState("");
  const [newMaterialDisclosure, setNewMaterialDisclosure] = useState("");
  const [newCareInstructions, setNewCareInstructions] = useState("");
  const [newClaimsApproved, setNewClaimsApproved] = useState(false);

  // Create drawer Visual Media Studio state
  const [queuedCutoutFile, setQueuedCutoutFile] = useState<File | null>(null);
  const [queuedCutoutPreview, setQueuedCutoutPreview] = useState<string | null>(null);
  const [createCutoutBusy, setCreateCutoutBusy] = useState(false);
  const [createCutoutProgress, setCreateCutoutProgress] = useState<{
    percent: number;
    stage: string;
  } | null>(null);
  const [queuedPhotos, setQueuedPhotos] = useState<QueuedStudioPhoto[]>([]);
  const [photoDragOver, setPhotoDragOver] = useState(false);
  const [createUploadProgress, setCreateUploadProgress] = useState<number | null>(null);
  const [newSparkleVideoFile, setNewSparkleVideoFile] = useState<File | null>(null);
  const [newSparkleVideoPreview, setNewSparkleVideoPreview] = useState("");
  const [newSparkleVideoUrl, setNewSparkleVideoUrl] = useState("");
  const [showCreateVideoUrl, setShowCreateVideoUrl] = useState(false);
  const [videoDragOver, setVideoDragOver] = useState(false);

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

  function handleApiFailure(
    res: Response,
    fallbackMessage: string,
    serverMessage?: string
  ) {
    if (res.status === 401) {
      setAuthExpired(true);
      setError(
        serverMessage ??
          "Your admin session has expired. Please sign in again to continue."
      );
      return;
    }
    setAuthExpired(false);
    setError(serverMessage ?? fallbackMessage);
  }

  async function loadStockLedger(skuQuery = "") {
    setLedgerOpen(true);
    setLedgerLoading(true);
    setError(null);
    setAuthExpired(false);
    try {
      const qs = skuQuery.trim()
        ? `?sku=${encodeURIComponent(skuQuery.trim())}`
        : "";
      const res = await fetch(`/api/admin/catalog/movements${qs}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        movements?: StockMovementEntryDTO[];
        activeReservations?: ActiveReservationEntryDTO[];
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        handleApiFailure(
          res,
          "Unable to load stock movement ledger.",
          json.error?.message
        );
        return;
      }
      setLedgerMovements(json.movements ?? []);
      setLedgerReservations(json.activeReservations ?? []);
    } catch {
      setError("Network error while loading stock movement ledger.");
    } finally {
      setLedgerLoading(false);
    }
  }

  async function handleInlineStockDelta(
    item: AdminCatalogStudioItemDTO,
    delta: number
  ) {
    if (!canWrite || !item.primaryVariantId) return;
    setBusy(true);
    setError(null);
    setAuthExpired(false);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/operations/stock", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: item.primaryVariantId,
          deltaQuantity: delta,
          reason: "Catalog Studio grid adjustment",
          idempotencyKey: buildStudioIdemKey(`grid-${item.primaryVariantId}`),
        }),
      });
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        adjustment?: {
          stockQuantity: number;
          reservedQuantity: number;
          availableQuantity: number;
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        handleApiFailure(
          res,
          "Unable to adjust stock.",
          json.error?.message
        );
        return;
      }
      const nextAvailable =
        typeof json.adjustment?.availableQuantity === "number"
          ? json.adjustment.availableQuantity
          : Math.max(0, item.totalAvailableStock + delta);
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                totalAvailableStock: nextAvailable,
              }
            : row
        )
      );
      setNotice(
        `Updated stock for ${item.title} (${nextAvailable} available).`
      );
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
    setAuthExpired(false);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/catalog/products/${encodeURIComponent(item.id)}`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        handleApiFailure(
          res,
          "Unable to update status.",
          json.error?.message
        );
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

  function addQueuedPhotos(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setQueuedPhotos((prev) => {
      const hasHero = prev.some((p) => p.isHero);
      const next = files.map((file, idx) => ({
        id: globalThis.crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        altText: newTitle.trim() ? `${newTitle.trim()} 4:5 studio view` : "",
        isHero: !hasHero && idx === 0,
      }));
      return [...prev, ...next];
    });
  }

  function handleCreatePhotoInput(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.length) {
      addQueuedPhotos(e.target.files);
      e.target.value = "";
    }
  }

  function handleCreatePhotoDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setPhotoDragOver(false);
    if (e.dataTransfer.files?.length) {
      addQueuedPhotos(e.dataTransfer.files);
    }
  }

  function setHeroPhoto(photoId: string) {
    setQueuedPhotos((prev) =>
      prev.map((p) => ({ ...p, isHero: p.id === photoId }))
    );
  }

  function removeQueuedPhoto(photoId: string) {
    setQueuedPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const remaining = prev.filter((p) => p.id !== photoId);
      const first = remaining[0];
      if (first && !remaining.some((p) => p.isHero)) {
        remaining[0] = { ...first, isHero: true };
      }
      return remaining;
    });
  }

  function selectCreateVideoFile(file: File) {
    if (newSparkleVideoPreview) URL.revokeObjectURL(newSparkleVideoPreview);
    setNewSparkleVideoFile(file);
    setNewSparkleVideoPreview(URL.createObjectURL(file));
    setNewSparkleVideoUrl("");
  }

  function clearCreateVideo() {
    if (newSparkleVideoPreview) URL.revokeObjectURL(newSparkleVideoPreview);
    setNewSparkleVideoFile(null);
    setNewSparkleVideoPreview("");
    setNewSparkleVideoUrl("");
  }

  async function handleCreateDraft(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    setCreateUploadProgress(null);

    const mrpPaiseValue = Math.round((Number(newMrpRupees) || 0) * 100);
    const pricePaiseValue = Math.round((Number(newPriceRupees) || 0) * 100);

    try {
      let resolvedSparkleUrl = newSparkleVideoUrl.trim() || null;
      if (newSparkleVideoFile) {
        const uploadedVideo = await uploadFileToCloudinary({
          file: newSparkleVideoFile,
          resourceType: "video",
        });
        resolvedSparkleUrl = uploadedVideo.secureUrl;
      }

      const res = await fetch("/api/admin/catalog/products", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          slug: newSlug.trim(),
          sku: newSku.trim(),
          categoryId: newCategoryId || null,
          mrpPaise: mrpPaiseValue,
          pricePaise: pricePaiseValue,
          occasion: newOccasion || null,
          weightGrams: newWeightGrams ? Number(newWeightGrams) : null,
          dimensionsText: newDimensionsText.trim() || null,
          platingDisclosure: newPlatingDisclosure.trim() || null,
          materialDisclosure: newMaterialDisclosure.trim() || null,
          careInstructions: newCareInstructions.trim() || null,
          claimsApproved: newClaimsApproved,
          sparkleVideoUrl: resolvedSparkleUrl,
          status: "draft",
        }),
      });
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        product?: { id?: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.product?.id) {
        handleApiFailure(
          res,
          "Unable to create jewelry piece.",
          json.error?.message
        );
        return;
      }

      const createdProductId = json.product.id;

      // Ensure primary variant exists with initial stock quantity
      let variantWarning: string | null = null;
      const variantRes = await fetch(
        `/api/admin/catalog/products/${encodeURIComponent(createdProductId)}/variants`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sku: newSku.trim(),
            initialStockQuantity: Math.max(0, Math.round(Number(newInitialStock) || 0)),
            active: true,
          }),
        }
      );
      if (!variantRes.ok) {
        const varJson = (await variantRes.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        if (variantRes.status === 401) {
          setAuthExpired(true);
        }
        variantWarning =
          varJson?.error?.message ?? "Initial stock variant could not be saved.";
      }

      let mediaWarning: string | null = variantWarning;
      if (queuedPhotos.length > 0) {
        setCreateUploadProgress(10);
        try {
          const orderedPhotos = [...queuedPhotos].sort((a, b) =>
            a.isHero === b.isHero ? 0 : a.isHero ? -1 : 1
          );
          for (const [idx, q] of orderedPhotos.entries()) {
            const uploaded = await uploadFileToCloudinary({
              file: q.file,
              resourceType: "image",
              productId: createdProductId,
            });
            const attachRes = await fetch(
              `/api/admin/catalog/products/${encodeURIComponent(createdProductId)}/images`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  cloudinaryPublicId: uploaded.publicId,
                  secureUrl: uploaded.secureUrl,
                  altText: q.altText.trim() || `${newTitle.trim()} 4:5 studio view`,
                  role: q.isHero ? "hero" : "detail",
                  width: uploaded.width,
                  height: uploaded.height,
                  bytes: uploaded.bytes,
                }),
              }
            );
            const attachRaw: unknown = await attachRes.json();
            const attachJson = attachRaw as { ok?: boolean; error?: { message?: string } };
            if (!attachRes.ok || !attachJson.ok) {
              throw new Error(
                attachJson.error?.message ?? "Unable to attach uploaded photo."
              );
            }
            setCreateUploadProgress(
              Math.round(((idx + 1) / orderedPhotos.length) * 100)
            );
          }
        } catch (err) {
          mediaWarning =
            err instanceof Error ? err.message : "Photo upload failed.";
        }
      }

      if (queuedCutoutFile) {
        try {
          const uploadedCutout = await uploadFileToCloudinary({
            file: queuedCutoutFile,
            resourceType: "image",
            productId: createdProductId,
          });
          await fetch(
            `/api/admin/catalog/products/${encodeURIComponent(createdProductId)}/images`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                cloudinaryPublicId: uploadedCutout.publicId,
                secureUrl: uploadedCutout.secureUrl,
                altText: `${newTitle.trim()} transparent try-on cutout`,
                role: "cutout",
                width: uploadedCutout.width,
                height: uploadedCutout.height,
                bytes: uploadedCutout.bytes,
              }),
            }
          );
        } catch (err) {
          mediaWarning =
            mediaWarning ??
            (err instanceof Error ? err.message : "Cutout upload failed.");
        }
      }

      if (newStatus === "active" && !mediaWarning) {
        const pubRes = await fetch(
          `/api/admin/catalog/products/${encodeURIComponent(createdProductId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "active" }),
          }
        );
        const pubRaw: unknown = await pubRes.json();
        const pubJson = pubRaw as { ok?: boolean; error?: { message?: string } };
        if (!pubRes.ok || !pubJson.ok) {
          mediaWarning =
            pubJson.error?.message ??
            "Saved as draft (complete required specs/media to publish live).";
        }
      }

      queuedPhotos.forEach((q) => URL.revokeObjectURL(q.previewUrl));
      setQueuedPhotos([]);
      clearCreateVideo();
      setNewTitle("");
      setNewSlug("");
      setSlugTouched(false);
      setNewSku("");
      setNewOccasion("");
      setNewInitialStock("10");
      setNewStatus("draft");
      setNewWeightGrams("");
      setNewDimensionsText("");
      setNewPlatingDisclosure("");
      setNewMaterialDisclosure("");
      setNewCareInstructions("");
      setNewClaimsApproved(false);
      setCreateOpen(false);

      if (mediaWarning) {
        setError(`Piece created, with warning: ${mediaWarning}`);
      } else {
        setNotice(
          newStatus === "active"
            ? "Jewelry piece published live with Cloudinary media."
            : "Draft jewelry piece & media created."
        );
      }
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error while creating product."
      );
    } finally {
      setCreateUploadProgress(null);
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
        <div className="thrisus-studio-drawer__head-actions">
          <button
            type="button"
            className="thrisus-studio-outline-btn"
            onClick={() => void loadStockLedger("")}
            data-testid="admin-catalog-ledger-btn"
          >
            Stock Ledger
          </button>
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
      </div>

      {error ? (
        <div className="auth-alert auth-alert-error" role="alert">
          <p style={{ margin: 0 }}>{error}</p>
          {authExpired ? (
            <div style={{ marginTop: "0.5rem" }}>
              <Link
                href="/auth/sign-in?next=%2Fadmin%2Fcatalog&reason=session_expired"
                className="thrisus-studio-outline-btn"
                data-testid="admin-reauth-link"
              >
                Sign in again
              </Link>
            </div>
          ) : null}
        </div>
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

      {ledgerOpen ? (
        <div
          className="thrisus-studio-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Stock movement ledger"
          data-testid="admin-stock-ledger-drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLedgerOpen(false);
          }}
        >
          <aside className="thrisus-studio-drawer thrisus-studio-drawer--wide">
            <div className="thrisus-studio-drawer__head">
              <div>
                <p className="thrisus-studio-eyebrow">Audit &amp; Reservations</p>
                <h2>Stock Movement Ledger</h2>
              </div>
              <button
                type="button"
                className="thrisus-studio-drawer__close"
                onClick={() => setLedgerOpen(false)}
                aria-label="Close stock ledger drawer"
              >
                <CloseIcon width={18} height={18} />
              </button>
            </div>

            <div className="thrisus-studio-drawer__body">
              <div className="thrisus-studio-form-row">
                <input
                  type="search"
                  value={ledgerSkuFilter}
                  onChange={(e) => setLedgerSkuFilter(e.target.value)}
                  placeholder="Filter by SKU or piece title..."
                  aria-label="Filter stock ledger by SKU"
                />
                <button
                  type="button"
                  className="thrisus-studio-outline-btn"
                  onClick={() => void loadStockLedger(ledgerSkuFilter)}
                >
                  Refresh Ledger
                </button>
              </div>

              {ledgerLoading ? (
                <p className="thrisus-studio-empty">Loading inventory ledger...</p>
              ) : (
                <>
                  <section className="thrisus-studio-media-panel">
                    <div className="thrisus-studio-media-panel__head">
                      <h3>Active Checkout Reservations ({ledgerReservations.length})</h3>
                    </div>
                    {ledgerReservations.length === 0 ? (
                      <p className="thrisus-studio-cell-sub">
                        No active checkout holds right now.
                      </p>
                    ) : (
                      <div className="thrisus-studio-table-wrap">
                        <table className="thrisus-studio-table">
                          <thead>
                            <tr>
                              <th>SKU</th>
                              <th>Piece</th>
                              <th>Qty</th>
                              <th>Expires</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ledgerReservations.map((resv) => (
                              <tr key={resv.id}>
                                <td><code>{resv.sku}</code></td>
                                <td>{resv.productTitle}</td>
                                <td className="thrisus-tabular">{resv.quantity}</td>
                                <td>{new Date(resv.expiresAt).toLocaleString("en-IN")}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  <section className="thrisus-studio-media-panel">
                    <div className="thrisus-studio-media-panel__head">
                      <h3>Recent Stock Movements ({ledgerMovements.length})</h3>
                    </div>
                    {ledgerMovements.length === 0 ? (
                      <p className="thrisus-studio-cell-sub">
                        No inventory movements recorded yet.
                      </p>
                    ) : (
                      <div className="thrisus-studio-table-wrap">
                        <table className="thrisus-studio-table">
                          <thead>
                            <tr>
                              <th>SKU / Piece</th>
                              <th>Delta</th>
                              <th>Balance</th>
                              <th>Reason / Ref</th>
                              <th>Timestamp</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ledgerMovements.map((mov) => (
                              <tr key={mov.id}>
                                <td>
                                  <code>{mov.sku}</code>
                                  <div className="thrisus-studio-cell-sub">
                                    {mov.productTitle}
                                  </div>
                                </td>
                                <td className="thrisus-tabular">
                                  <strong>
                                    {mov.deltaQuantity > 0
                                      ? `+${mov.deltaQuantity}`
                                      : mov.deltaQuantity}
                                  </strong>
                                </td>
                                <td className="thrisus-tabular">{mov.balanceAfter}</td>
                                <td>
                                  {mov.reason}
                                  {mov.orderRef ? (
                                    <div className="thrisus-studio-cell-sub">
                                      Ref: {mov.orderRef}
                                    </div>
                                  ) : null}
                                </td>
                                <td>
                                  {new Date(mov.createdAt).toLocaleString("en-IN", {
                                    dateStyle: "short",
                                    timeStyle: "short",
                                  })}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          </aside>
        </div>
      ) : null}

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
          <aside className="thrisus-studio-drawer thrisus-studio-drawer--wide">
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
              <form
                id="thrisus-studio-create-form"
                className="thrisus-studio-2col"
                onSubmit={handleCreateDraft}
              >
                {/* Left Column — Details, Rupee Pricing & Craft Specs */}
                <div className="thrisus-studio-col thrisus-studio-drawer__form">
                  <h3>Details, ₹ Pricing &amp; Craft Specs</h3>
                  <div className="thrisus-studio-form-row">
                    <label className="thrisus-studio-field">
                      <span>Product Title</span>
                      <input
                        type="text"
                        required
                        value={newTitle}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewTitle(val);
                          if (!slugTouched) setNewSlug(slugifyTitle(val));
                        }}
                        placeholder="Royal Kundan Bridal Choker"
                      />
                    </label>
                    <label className="thrisus-studio-field">
                      <span>URL Slug</span>
                      <input
                        type="text"
                        required
                        value={newSlug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setNewSlug(e.target.value);
                        }}
                        placeholder="royal-kundan-bridal-choker"
                      />
                    </label>
                  </div>

                  <div className="thrisus-studio-form-row">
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
                    <label className="thrisus-studio-field">
                      <span>Occasion</span>
                      <select
                        value={newOccasion}
                        onChange={(e) =>
                          setNewOccasion(e.target.value as "" | ProductOccasion)
                        }
                      >
                        <option value="">All Occasions</option>
                        <option value="bridal">Bridal</option>
                        <option value="festive">Festive</option>
                        <option value="daily">Daily</option>
                      </select>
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
                      <span>Initial Stock Qty</span>
                      <input
                        type="number"
                        min={0}
                        value={newInitialStock}
                        onChange={(e) => setNewInitialStock(e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="thrisus-studio-field">
                    <span>Initial Status</span>
                    <div className="thrisus-studio-status-pills">
                      <button
                        type="button"
                        className={`thrisus-studio-status-pill ${
                          newStatus === "draft" ? "thrisus-studio-status-pill--active" : ""
                        }`}
                        onClick={() => setNewStatus("draft")}
                      >
                        Save as Draft
                      </button>
                      <button
                        type="button"
                        className={`thrisus-studio-status-pill ${
                          newStatus === "active" ? "thrisus-studio-status-pill--active" : ""
                        }`}
                        onClick={() => setNewStatus("active")}
                      >
                        Publish Live
                      </button>
                    </div>
                  </div>

                  <div className="thrisus-studio-form-row">
                    <label className="thrisus-studio-field">
                      <span>MRP (₹)</span>
                      <input
                        type="number"
                        required
                        min={1}
                        step="1"
                        value={newMrpRupees}
                        onChange={(e) => setNewMrpRupees(e.target.value)}
                      />
                    </label>
                    <label className="thrisus-studio-field">
                      <span>Selling Price (₹)</span>
                      <input
                        type="number"
                        required
                        min={1}
                        step="1"
                        value={newPriceRupees}
                        onChange={(e) => setNewPriceRupees(e.target.value)}
                      />
                    </label>
                    <div className="thrisus-studio-field">
                      <span>Savings</span>
                      <div className="thrisus-studio-discount-pill">
                        {Number(newMrpRupees) > Number(newPriceRupees) &&
                        Number(newMrpRupees) > 0
                          ? `${Math.round(
                              ((Number(newMrpRupees) - Number(newPriceRupees)) /
                                Number(newMrpRupees)) *
                                100
                            )}% OFF`
                          : "At MRP"}
                      </div>
                    </div>
                  </div>

                  <h3>Imitation Jewelry Craft Specs</h3>
                  <div className="thrisus-studio-form-row">
                    <label className="thrisus-studio-field">
                      <span>Gross Weight (g)</span>
                      <input
                        type="number"
                        step="0.1"
                        value={newWeightGrams}
                        onChange={(e) => setNewWeightGrams(e.target.value)}
                        placeholder="48.5"
                      />
                    </label>
                    <label className="thrisus-studio-field">
                      <span>Dimensions</span>
                      <input
                        type="text"
                        value={newDimensionsText}
                        onChange={(e) => setNewDimensionsText(e.target.value)}
                        placeholder="Necklace 18 in • Earrings 4.5 cm"
                      />
                    </label>
                  </div>

                  <label className="thrisus-studio-field">
                    <span>Anti-Tarnish Plating</span>
                    <input
                      type="text"
                      value={newPlatingDisclosure}
                      onChange={(e) => setNewPlatingDisclosure(e.target.value)}
                      placeholder="1.5 Micron 22K Gold Anti-Tarnish Finish"
                    />
                  </label>

                  <label className="thrisus-studio-field">
                    <span>Base Metal</span>
                    <input
                      type="text"
                      value={newMaterialDisclosure}
                      onChange={(e) => setNewMaterialDisclosure(e.target.value)}
                      placeholder="Skin-Safe Brass/Copper Alloy"
                    />
                  </label>

                  <label className="thrisus-studio-field">
                    <span>Care Instructions</span>
                    <input
                      type="text"
                      value={newCareInstructions}
                      onChange={(e) => setNewCareInstructions(e.target.value)}
                      placeholder="Store in velvet chest; avoid perfume spray."
                    />
                  </label>

                  <label className="thrisus-studio-checkbox">
                    <input
                      type="checkbox"
                      checked={newClaimsApproved}
                      onChange={(e) => setNewClaimsApproved(e.target.checked)}
                    />
                    <span>Compliance &amp; Imitation Disclosure Approved</span>
                  </label>
                </div>

                {/* Right Column — Visual Media Studio */}
                <div className="thrisus-studio-col">
                  <section className="thrisus-studio-media-panel">
                    <div className="thrisus-studio-media-panel__head">
                      <h3>4:5 Product Photos ({queuedPhotos.length})</h3>
                    </div>

                    <label
                      className={`thrisus-studio-dropzone ${
                        photoDragOver ? "thrisus-studio-dropzone--active" : ""
                      }`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setPhotoDragOver(true);
                      }}
                      onDragLeave={() => setPhotoDragOver(false)}
                      onDrop={handleCreatePhotoDrop}
                    >
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={handleCreatePhotoInput}
                      />
                      <strong>Drop 4:5 photos or click to select</strong>
                      <span>JPG, PNG, WebP up to 10 MB • Multi-photo gallery</span>
                    </label>

                    {createUploadProgress !== null ? (
                      <div className="thrisus-studio-progress" aria-label="Upload progress">
                        <div
                          className="thrisus-studio-progress__bar"
                          style={{ width: `${createUploadProgress}%` }}
                        />
                      </div>
                    ) : null}

                    {queuedPhotos.length > 0 ? (
                      <div className="thrisus-studio-photo-grid">
                        {queuedPhotos.map((photo) => (
                          <div key={photo.id} className="thrisus-studio-photo-card">
                            <div className="thrisus-studio-photo-card__frame">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={photo.previewUrl} alt={photo.altText || "Preview"} />
                              {photo.isHero ? (
                                <span className="thrisus-studio-hero-badge">★ Primary Hero</span>
                              ) : null}
                            </div>
                            <input
                              type="text"
                              value={photo.altText}
                              onChange={(e) =>
                                setQueuedPhotos((prev) =>
                                  prev.map((p) =>
                                    p.id === photo.id
                                      ? { ...p, altText: e.target.value }
                                      : p
                                  )
                                )
                              }
                              placeholder="Alt text..."
                            />
                            <div className="thrisus-studio-photo-card__actions">
                              <button
                                type="button"
                                className="thrisus-studio-mini-btn"
                                onClick={() => setHeroPhoto(photo.id)}
                              >
                                {photo.isHero ? "★ Hero" : "Set Hero"}
                              </button>
                              <button
                                type="button"
                                className="thrisus-studio-mini-btn thrisus-studio-mini-btn--danger"
                                onClick={() => removeQueuedPhoto(photo.id)}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </section>

                  <section className="thrisus-studio-media-panel">
                    <div className="thrisus-studio-media-panel__head">
                      <h3>9:16 Vertical Sparkle Video</h3>
                      <button
                        type="button"
                        className="thrisus-studio-mini-btn"
                        onClick={() => setShowCreateVideoUrl((v) => !v)}
                      >
                        {showCreateVideoUrl ? "Upload File" : "Paste URL instead"}
                      </button>
                    </div>

                    {(newSparkleVideoPreview || newSparkleVideoUrl) ? (
                      <div className="thrisus-studio-reel-frame">
                        <video
                          src={newSparkleVideoPreview || newSparkleVideoUrl}
                          controls
                          muted
                          loop
                          playsInline
                        />
                      </div>
                    ) : null}

                    {!showCreateVideoUrl ? (
                      <label
                        className={`thrisus-studio-dropzone ${
                          videoDragOver ? "thrisus-studio-dropzone--active" : ""
                        }`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setVideoDragOver(true);
                        }}
                        onDragLeave={() => setVideoDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setVideoDragOver(false);
                          const file = e.dataTransfer.files?.[0];
                          if (file) selectCreateVideoFile(file);
                        }}
                      >
                        <input
                          type="file"
                          accept="video/mp4,video/quicktime,video/webm"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) selectCreateVideoFile(file);
                          }}
                        />
                        <strong>
                          {newSparkleVideoFile
                            ? `Selected: ${newSparkleVideoFile.name}`
                            : "Drop 9:16 video or click to browse"}
                        </strong>
                        <span>MP4, MOV, WebM up to 30 MB • Direct Cloudinary Reel</span>
                      </label>
                    ) : (
                      <label className="thrisus-studio-field">
                        <span>9:16 Sparkle Reel Video URL</span>
                        <input
                          type="url"
                          value={newSparkleVideoUrl}
                          onChange={(e) => setNewSparkleVideoUrl(e.target.value)}
                          placeholder="https://res.cloudinary.com/.../sparkle.mp4"
                        />
                      </label>
                    )}

                    {(newSparkleVideoFile || newSparkleVideoUrl) ? (
                      <button
                        type="button"
                        className="thrisus-studio-mini-btn thrisus-studio-mini-btn--danger"
                        onClick={clearCreateVideo}
                      >
                        Clear Sparkle Video
                      </button>
                    ) : null}
                  </section>

                  <section className="thrisus-studio-media-panel">
                    <div className="thrisus-studio-media-panel__head">
                      <h3>Virtual Try-On Cutout Studio</h3>
                      <span className="thrisus-studio-cell-sub">Optional PNG</span>
                    </div>
                    <div className="thrisus-studio-cutout-checkerboard">
                      {queuedCutoutPreview ? (
                        <Image
                          src={queuedCutoutPreview}
                          alt="Queued transparent try-on cutout preview"
                          width={160}
                          height={200}
                          unoptimized
                          className="thrisus-studio-cutout-img"
                        />
                      ) : (
                        <span className="thrisus-studio-cell-sub">
                          No Try-On Cutout Queued
                        </span>
                      )}
                    </div>
                    {createCutoutProgress ? (
                      <div className="thrisus-studio-cutout-progress">
                        <div className="thrisus-studio-progress">
                          <div
                            className="thrisus-studio-progress__bar"
                            style={{ width: `${createCutoutProgress.percent}%` }}
                          />
                        </div>
                        <span className="thrisus-studio-cell-sub">
                          {createCutoutProgress.stage} ({createCutoutProgress.percent}%)
                        </span>
                      </div>
                    ) : null}
                    <div className="thrisus-studio-cutout-actions">
                      <button
                        type="button"
                        disabled={createCutoutBusy || busy || queuedPhotos.length === 0}
                        className="thrisus-studio-btn-primary"
                        onClick={() => {
                          const hero =
                            queuedPhotos.find((p) => p.isHero) ?? queuedPhotos[0];
                          if (!hero) return;
                          setCreateCutoutBusy(true);
                          setError(null);
                          void extractAdminJewelryCutoutFile({
                            imageUrl: hero.previewUrl,
                            filenameBase: newSlug || newTitle || "jewelry",
                            onProgress: (p) => setCreateCutoutProgress(p),
                          })
                            .then((file) => {
                              if (queuedCutoutPreview) URL.revokeObjectURL(queuedCutoutPreview);
                              setQueuedCutoutFile(file);
                              setQueuedCutoutPreview(URL.createObjectURL(file));
                            })
                            .catch((err) => {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : "Unable to extract cutout."
                              );
                            })
                            .finally(() => {
                              setCreateCutoutBusy(false);
                              setCreateCutoutProgress(null);
                            });
                        }}
                      >
                        {createCutoutBusy
                          ? "Extracting..."
                          : "✨ Auto-Extract from Hero"}
                      </button>
                      <label className="thrisus-studio-mini-btn thrisus-studio-cutout-upload-label">
                        Upload Transparent PNG
                        <input
                          type="file"
                          accept="image/png"
                          className="thrisus-sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            if (queuedCutoutPreview) URL.revokeObjectURL(queuedCutoutPreview);
                            setQueuedCutoutFile(file);
                            setQueuedCutoutPreview(URL.createObjectURL(file));
                          }}
                        />
                      </label>
                      {queuedCutoutFile ? (
                        <button
                          type="button"
                          className="thrisus-studio-mini-btn thrisus-studio-mini-btn--danger"
                          onClick={() => {
                            if (queuedCutoutPreview) URL.revokeObjectURL(queuedCutoutPreview);
                            setQueuedCutoutFile(null);
                            setQueuedCutoutPreview(null);
                          }}
                        >
                          Clear Cutout
                        </button>
                      ) : null}
                    </div>
                  </section>

                </div>
              </form>
            </div>

            <footer className="thrisus-studio-drawer__footer">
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
                form="thrisus-studio-create-form"
                disabled={busy}
                className="thrisus-studio-primary-btn"
              >
                {busy
                  ? "Uploading & Saving..."
                  : newStatus === "active"
                  ? "Publish Jewelry Piece"
                  : "Create Draft Piece"}
              </button>
            </footer>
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
                            {item.categoryName ?? "Uncategorized"} •{" "}
                            {item.photoCount} {item.photoCount === 1 ? "photo" : "photos"}
                            {item.hasSparkleVideo ? (
                              <>
                                {" "}
                                <span className="thrisus-studio-reel-pill">9:16 Reel</span>
                              </>
                            ) : null}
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
