"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { CloseIcon } from "@/components/ui/icons";
import type {
  AdminCategoryDTO,
  AdminProductDetailDTO,
  AdminVariantDTO,
} from "@/lib/admin/catalog-service";
import { extractAdminJewelryCutoutFile } from "@/lib/media/admin-cutout-extractor";
import { uploadFileToCloudinary } from "@/lib/media/client-upload";
import type { CatalogStatus, ProductOccasion } from "@/types/database.types";

export interface AdminProductDrawerProps {
  productId: string;
  categories: AdminCategoryDTO[];
  canWrite: boolean;
  onClose: () => void;
  onSaved: () => void;
}

function buildDrawerIdemKey(prefix: string): string {
  return `${prefix}-${globalThis.crypto.randomUUID()}`;
}

export function AdminProductDrawer({
  productId,
  categories,
  canWrite,
  onClose,
  onSaved,
}: AdminProductDrawerProps) {
  const [product, setProduct] = useState<AdminProductDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authExpired, setAuthExpired] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Core + Craft fields
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [occasion, setOccasion] = useState<"" | ProductOccasion>("");
  const [status, setStatus] = useState<CatalogStatus>("draft");
  const [mrpRupees, setMrpRupees] = useState("1999");
  const [priceRupees, setPriceRupees] = useState("1499");
  const [weightGrams, setWeightGrams] = useState("");
  const [platingDisclosure, setPlatingDisclosure] = useState("");
  const [materialDisclosure, setMaterialDisclosure] = useState("");
  const [dimensionsText, setDimensionsText] = useState("");
  const [careInstructions, setCareInstructions] = useState("");
  const [claimsApproved, setClaimsApproved] = useState(false);
  const [sparkleReelUrl, setSparkleReelUrl] = useState("");
  const [showVideoUrlInput, setShowVideoUrlInput] = useState(false);
  const [photoDragOver, setPhotoDragOver] = useState(false);
  const [videoDragOver, setVideoDragOver] = useState(false);
  const [photoUploadProgress, setPhotoUploadProgress] = useState<number | null>(null);
  const [videoUploading, setVideoUploading] = useState(false);
  const [cutoutBusy, setCutoutBusy] = useState(false);
  const [cutoutProgress, setCutoutProgress] = useState<{
    percent: number;
    stage: string;
  } | null>(null);

  // New Variant Matrix row
  const [newVarSku, setNewVarSku] = useState("");
  const [newVarFinish, setNewVarFinish] = useState("");
  const [newVarSize, setNewVarSize] = useState("");
  const [newVarPrice, setNewVarPrice] = useState("");
  const [uploadAltText, setUploadAltText] = useState("");

  function hydrateForm(p: AdminProductDetailDTO) {
    setProduct(p);
    setTitle(p.title);
    setSlug(p.slug);
    setCategoryId(p.categoryId ?? "");
    setOccasion(p.occasion ?? "");
    setStatus(p.status);
    setMrpRupees(String(Math.round(p.mrpPaise / 100)));
    setPriceRupees(String(Math.round(p.pricePaise / 100)));
    setWeightGrams(p.weightGrams ? String(p.weightGrams) : "");
    setPlatingDisclosure(p.platingDisclosure ?? "");
    setMaterialDisclosure(p.materialDisclosure ?? "");
    setDimensionsText(p.dimensionsText ?? "");
    setCareInstructions(p.careInstructions ?? "");
    setClaimsApproved(p.claimsApproved);
    setSparkleReelUrl(p.sparkleVideoUrl ?? "");
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/catalog/products/${encodeURIComponent(productId)}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((raw: unknown) => {
        if (!active) return;
        const json = raw as {
          ok?: boolean;
          product?: AdminProductDetailDTO;
          error?: { message?: string };
        };
        if (!json.ok || !json.product) {
          setError(json.error?.message ?? "Unable to load product details.");
          return;
        }
        hydrateForm(json.product);
      })
      .catch(() => {
        if (active) setError("Network error while loading product detail.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function refreshDetail() {
    const res = await fetch(
      `/api/admin/catalog/products/${encodeURIComponent(productId)}`,
      { cache: "no-store" }
    );
    const raw: unknown = await res.json();
    const json = raw as { ok?: boolean; product?: AdminProductDetailDTO };
    if (res.ok && json.ok && json.product) {
      hydrateForm(json.product);
    }
  }

  async function handleSaveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/admin/catalog/products/${encodeURIComponent(productId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            slug: slug.trim(),
            categoryId: categoryId || null,
            occasion: occasion || null,
            status,
            mrpPaise: Math.round((Number(mrpRupees) || 0) * 100),
            pricePaise: Math.round((Number(priceRupees) || 0) * 100),
            weightGrams: weightGrams ? Number(weightGrams) : null,
            platingDisclosure: platingDisclosure.trim() || null,
            materialDisclosure: materialDisclosure.trim() || null,
            dimensionsText: dimensionsText.trim() || null,
            careInstructions: careInstructions.trim() || null,
            claimsApproved,
            sparkleVideoUrl: sparkleReelUrl.trim() || null,
          }),
        }
      );
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to save product specs.");
        return;
      }
      setFeedback("Product specs & pricing saved to audit log.");
      await refreshDetail();
      onSaved();
    } catch {
      setError("Network error while saving product.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadPhotoFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0 || !product || !canWrite) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    setPhotoUploadProgress(5);

    try {
      let currentCount = product.images.length;
      for (const [idx, file] of files.entries()) {
        const uploaded = await uploadFileToCloudinary({
          file,
          resourceType: "image",
          productId: product.id,
        });

        const attachRes = await fetch(
          `/api/admin/catalog/products/${encodeURIComponent(product.id)}/images`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              cloudinaryPublicId: uploaded.publicId,
              secureUrl: uploaded.secureUrl,
              altText: uploadAltText.trim() || `${title} 4:5 studio view`,
              role: currentCount === 0 ? "hero" : "detail",
              width: uploaded.width,
              height: uploaded.height,
              bytes: uploaded.bytes,
            }),
          }
        );
        const attachRaw: unknown = await attachRes.json();
        const attachJson = attachRaw as { ok?: boolean; error?: { message?: string } };
        if (!attachRes.ok || !attachJson.ok) {
          throw new Error(attachJson.error?.message ?? "Unable to attach uploaded image.");
        }
        currentCount += 1;
        setPhotoUploadProgress(Math.round(((idx + 1) / files.length) * 100));
      }

      setUploadAltText("");
      setFeedback(
        files.length > 1
          ? `Uploaded & attached ${files.length} 4:5 Cloudinary photos.`
          : "4:5 Cloudinary media attached."
      );
      await refreshDetail();
      onSaved();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error during Cloudinary upload."
      );
    } finally {
      setBusy(false);
      setPhotoUploadProgress(null);
    }
  }

  function handleCloudinaryUpload(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files?.length) {
      void uploadPhotoFiles(event.target.files);
      event.target.value = "";
    }
  }

  function handlePhotoDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setPhotoDragOver(false);
    if (event.dataTransfer.files?.length) {
      void uploadPhotoFiles(event.dataTransfer.files);
    }
  }

  async function persistCutoutFile(cutoutFile: File) {
    if (!product || !canWrite) return;
    const uploaded = await uploadFileToCloudinary({
      file: cutoutFile,
      productId: product.id,
      resourceType: "image",
    });
    const attachRes = await fetch(
      `/api/admin/catalog/products/${encodeURIComponent(product.id)}/images`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cloudinaryPublicId: uploaded.publicId,
          secureUrl: uploaded.secureUrl,
          altText: `${title.trim() || product.title} transparent try-on cutout`,
          role: "cutout",
          width: uploaded.width,
          height: uploaded.height,
          bytes: uploaded.bytes,
        }),
      }
    );
    const attachJson = (await attachRes.json()) as {
      ok?: boolean;
      error?: { message?: string };
    };
    if (!attachRes.ok || !attachJson.ok) {
      throw new Error(attachJson.error?.message ?? "Unable to save try-on cutout.");
    }
    await refreshDetail();
    onSaved();
  }

  async function handleAutoExtractCutout() {
    if (!product || !canWrite) return;
    const galleryOnly = product.images.filter((img) => img.role !== "cutout");
    const hero = galleryOnly.find((img) => img.role === "hero") ?? galleryOnly[0];
    if (!hero) {
      setError("Upload a 4:5 Hero studio photo before running AI cutout extraction.");
      return;
    }

    setCutoutBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const cutoutFile = await extractAdminJewelryCutoutFile({
        imageUrl: hero.secureUrl,
        filenameBase: slug || title || product.slug,
        onProgress: (p) => setCutoutProgress(p),
      });
      setCutoutProgress({ percent: 96, stage: "Uploading PNG to Cloudinary..." });
      await persistCutoutFile(cutoutFile);
      setFeedback("Transparent jewelry cutout extracted and saved for Virtual Try-On.");
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} You can also upload a transparent PNG manually below.`
          : "AI cutout extraction failed. Upload a transparent PNG manually below."
      );
    } finally {
      setCutoutBusy(false);
      setCutoutProgress(null);
    }
  }

  async function handleManualCutoutChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !product || !canWrite) return;

    setCutoutBusy(true);
    setError(null);
    setFeedback(null);
    setCutoutProgress({ percent: 50, stage: "Uploading transparent PNG..." });
    try {
      await persistCutoutFile(file);
      setFeedback("Custom transparent PNG cutout saved for Virtual Try-On.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cutout upload failed.");
    } finally {
      setCutoutBusy(false);
      setCutoutProgress(null);
    }
  }

  async function handleDeleteImage(imageId: string) {
    if (!product || !canWrite) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/catalog/products/${encodeURIComponent(product.id)}/images?imageId=${encodeURIComponent(imageId)}`,
        { method: "DELETE" }
      );
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to remove photo.");
        return;
      }
      setFeedback("Photo removed from gallery.");
      await refreshDetail();
      onSaved();
    } catch {
      setError("Network error while removing photo.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadSparkleVideo(file: File) {
    if (!product || !canWrite) return;
    setVideoUploading(true);
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const uploaded = await uploadFileToCloudinary({
        file,
        resourceType: "video",
        productId: product.id,
      });
      setSparkleReelUrl(uploaded.secureUrl);
      const saveRes = await fetch(
        `/api/admin/catalog/products/${encodeURIComponent(product.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            slug: slug.trim(),
            categoryId: categoryId || null,
            occasion: occasion || null,
            status,
            mrpPaise: Math.round((Number(mrpRupees) || 0) * 100),
            pricePaise: Math.round((Number(priceRupees) || 0) * 100),
            weightGrams: weightGrams ? Number(weightGrams) : null,
            platingDisclosure: platingDisclosure.trim() || null,
            materialDisclosure: materialDisclosure.trim() || null,
            dimensionsText: dimensionsText.trim() || null,
            careInstructions: careInstructions.trim() || null,
            claimsApproved,
            sparkleVideoUrl: uploaded.secureUrl,
          }),
        }
      );
      const saveRaw: unknown = await saveRes.json();
      const saveJson = saveRaw as { ok?: boolean; error?: { message?: string } };
      if (!saveRes.ok || !saveJson.ok) {
        setFeedback("9:16 sparkle video uploaded to Cloudinary. Click Save Specs to persist.");
      } else {
        setFeedback("9:16 sparkle video uploaded to Cloudinary & saved to Supabase.");
        await refreshDetail();
        onSaved();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error during video upload."
      );
    } finally {
      setVideoUploading(false);
      setBusy(false);
    }
  }

  function handleVideoInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void uploadSparkleVideo(file);
      event.target.value = "";
    }
  }

  function handleVideoDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setVideoDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void uploadSparkleVideo(file);
    }
  }

  async function handleAddVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || !product) return;
    setBusy(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/admin/catalog/products/${encodeURIComponent(product.id)}/variants`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sku: newVarSku.trim(),
            colorLabel: newVarFinish.trim() || null,
            sizeLabel: newVarSize.trim() || null,
            priceOverridePaise: newVarPrice ? Number(newVarPrice) : null,
            active: true,
          }),
        }
      );
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to add variant SKU.");
        return;
      }
      setNewVarSku("");
      setNewVarFinish("");
      setNewVarSize("");
      setNewVarPrice("");
      setFeedback("Variant SKU added.");
      await refreshDetail();
      onSaved();
    } catch {
      setError("Network error while adding variant.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVariantStockDelta(v: AdminVariantDTO, delta: number) {
    if (!canWrite) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/operations/stock", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: v.id,
          deltaQuantity: delta,
          reason: "Catalog Studio inline adjustment",
          idempotencyKey: buildDrawerIdemKey(`studio-${v.id}`),
        }),
      });
      const raw: unknown = await res.json();
      const json = raw as {
        ok?: boolean;
        adjustment?: { availableQuantity?: number };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        if (res.status === 401) setAuthExpired(true);
        setError(json.error?.message ?? "Unable to adjust stock.");
        return;
      }
      setAuthExpired(false);
      setFeedback(
        typeof json.adjustment?.availableQuantity === "number"
          ? `Updated stock for ${v.sku} (${json.adjustment.availableQuantity} available).`
          : `Updated stock for ${v.sku}.`
      );
      await refreshDetail();
      onSaved();
    } catch {
      setError("Network error while adjusting stock.");
    } finally {
      setBusy(false);
    }
  }

  const mrpNum = Math.round((Number(mrpRupees) || 0) * 100);
  const priceNum = Math.round((Number(priceRupees) || 0) * 100);
  const discountPct =
    mrpNum > priceNum && mrpNum > 0
      ? Math.round(((mrpNum - priceNum) / mrpNum) * 100)
      : 0;

  return (
    <div
      className="thrisus-studio-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Jewelry product studio editor"
      data-testid="admin-product-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="thrisus-studio-drawer thrisus-studio-drawer--wide">
        <div className="thrisus-studio-drawer__head">
          <div>
            <p className="thrisus-studio-eyebrow">Jewelry Product Studio</p>
            <h2>{product ? product.title : "Loading Piece..."}</h2>
          </div>
          <div className="thrisus-studio-drawer__head-actions">
            <Link
              href={`/admin/catalog/${encodeURIComponent(productId)}`}
              className="thrisus-studio-outline-btn"
            >
              Full Editor ↗
            </Link>
            <button
              type="button"
              className="thrisus-studio-drawer__close"
              onClick={onClose}
              aria-label="Close product studio drawer"
            >
              <CloseIcon width={18} height={18} />
            </button>
          </div>
        </div>

        <div className="thrisus-studio-drawer__body">
          {error ? (
            <div className="auth-alert auth-alert-error" role="alert">
              <p style={{ margin: 0 }}>{error}</p>
              {authExpired ? (
                <div style={{ marginTop: "0.5rem" }}>
                  <Link
                    href="/auth/sign-in?next=%2Fadmin%2Fcatalog&reason=session_expired"
                    className="thrisus-studio-outline-btn"
                    data-testid="admin-drawer-reauth-link"
                  >
                    Sign in again
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}
          {feedback ? (
            <p className="auth-alert auth-alert-success" role="status">
              {feedback}
            </p>
          ) : null}

          {loading ? (
            <p className="thrisus-studio-empty">Loading jewelry specs...</p>
          ) : !product ? (
            <p className="thrisus-studio-empty">Product unavailable.</p>
          ) : (
            <>
              <div className="thrisus-studio-2col">
                <form
                  id="thrisus-studio-edit-form"
                  className="thrisus-studio-drawer__form thrisus-studio-col"
                  onSubmit={handleSaveProduct}
                >
                  <h3>Details, ₹ Pricing &amp; Craft Specs</h3>
                  <div className="thrisus-studio-form-row">
                    <label className="thrisus-studio-field">
                      <span>Title</span>
                      <input
                        type="text"
                        required
                        disabled={!canWrite}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                      />
                    </label>
                    <label className="thrisus-studio-field">
                      <span>Slug</span>
                      <input
                        type="text"
                        required
                        disabled={!canWrite}
                        value={slug}
                        onChange={(e) => setSlug(e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="thrisus-studio-form-row">
                    <label className="thrisus-studio-field">
                      <span>Category</span>
                      <select
                        disabled={!canWrite}
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                      >
                        <option value="">Uncategorized</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="thrisus-studio-field">
                      <span>Occasion</span>
                      <select
                        disabled={!canWrite}
                        value={occasion}
                        onChange={(e) =>
                          setOccasion(e.target.value as "" | ProductOccasion)
                        }
                      >
                        <option value="">All Occasions</option>
                        <option value="bridal">Bridal</option>
                        <option value="festive">Festive</option>
                        <option value="daily">Daily</option>
                      </select>
                    </label>
                  </div>

                  <div className="thrisus-studio-field">
                    <span>Publish Status</span>
                    <div className="thrisus-studio-status-pills">
                      <button
                        type="button"
                        disabled={!canWrite}
                        className={`thrisus-studio-status-pill ${
                          status === "draft" ? "thrisus-studio-status-pill--active" : ""
                        }`}
                        onClick={() => setStatus("draft")}
                      >
                        Save as Draft
                      </button>
                      <button
                        type="button"
                        disabled={!canWrite}
                        className={`thrisus-studio-status-pill ${
                          status === "active" ? "thrisus-studio-status-pill--active" : ""
                        }`}
                        onClick={() => setStatus("active")}
                      >
                        Publish Live
                      </button>
                      <button
                        type="button"
                        disabled={!canWrite}
                        className={`thrisus-studio-status-pill ${
                          status === "archived" ? "thrisus-studio-status-pill--active" : ""
                        }`}
                        onClick={() => setStatus("archived")}
                      >
                        Archived
                      </button>
                    </div>
                  </div>

                  <div className="thrisus-studio-form-row">
                    <label className="thrisus-studio-field">
                      <span>MRP (₹)</span>
                      <input
                        type="number"
                        min={1}
                        step="1"
                        disabled={!canWrite}
                        value={mrpRupees}
                        onChange={(e) => setMrpRupees(e.target.value)}
                      />
                    </label>
                    <label className="thrisus-studio-field">
                      <span>Selling Price (₹)</span>
                      <input
                        type="number"
                        min={1}
                        step="1"
                        disabled={!canWrite}
                        value={priceRupees}
                        onChange={(e) => setPriceRupees(e.target.value)}
                      />
                    </label>
                    <div className="thrisus-studio-field">
                      <span>Discount Preview</span>
                      <div className="thrisus-studio-discount-pill">
                        {discountPct > 0 ? `${discountPct}% OFF` : "At MRP"}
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
                        disabled={!canWrite}
                        value={weightGrams}
                        onChange={(e) => setWeightGrams(e.target.value)}
                        placeholder="48.5"
                      />
                    </label>
                    <label className="thrisus-studio-field">
                      <span>Dimensions</span>
                      <input
                        type="text"
                        disabled={!canWrite}
                        value={dimensionsText}
                        onChange={(e) => setDimensionsText(e.target.value)}
                        placeholder="Necklace 18 in • Earrings 4.5 cm"
                      />
                    </label>
                  </div>

                  <label className="thrisus-studio-field">
                    <span>Anti-Tarnish Plating Thickness</span>
                    <input
                      type="text"
                      disabled={!canWrite}
                      value={platingDisclosure}
                      onChange={(e) => setPlatingDisclosure(e.target.value)}
                      placeholder="1.5 Micron 22K Gold Anti-Tarnish Finish"
                    />
                  </label>

                  <label className="thrisus-studio-field">
                    <span>Base Metal &amp; Stone Composition</span>
                    <input
                      type="text"
                      disabled={!canWrite}
                      value={materialDisclosure}
                      onChange={(e) => setMaterialDisclosure(e.target.value)}
                      placeholder="Skin-Safe Brass/Copper Alloy with Synthetic Kundan"
                    />
                  </label>

                  <label className="thrisus-studio-field">
                    <span>Care Instructions</span>
                    <input
                      type="text"
                      disabled={!canWrite}
                      value={careInstructions}
                      onChange={(e) => setCareInstructions(e.target.value)}
                      placeholder="Store in velvet chest; avoid perfume spray."
                    />
                  </label>

                  <label className="thrisus-studio-checkbox">
                    <input
                      type="checkbox"
                      disabled={!canWrite}
                      checked={claimsApproved}
                      onChange={(e) => setClaimsApproved(e.target.checked)}
                    />
                    <span>Compliance &amp; Imitation Disclosure Approved</span>
                  </label>
                </form>

                {/* Right Column — Visual Media Studio (4:5 Photos + 9:16 Sparkle Reel) */}
                <div className="thrisus-studio-col">
                  <section className="thrisus-studio-media-panel">
                    <div className="thrisus-studio-media-panel__head">
                      <h3>
                        4:5 Studio Photos (
                        {product.images.filter((img) => img.role !== "cutout").length})
                      </h3>
                    </div>

                    {canWrite ? (
                      <>
                        <input
                          type="text"
                          value={uploadAltText}
                          onChange={(e) => setUploadAltText(e.target.value)}
                          placeholder="Alt text for new 4:5 photos (optional)"
                        />
                        <label
                          className={`thrisus-studio-dropzone ${
                            photoDragOver ? "thrisus-studio-dropzone--active" : ""
                          }`}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setPhotoDragOver(true);
                          }}
                          onDragLeave={() => setPhotoDragOver(false)}
                          onDrop={handlePhotoDrop}
                        >
                          <input
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            onChange={handleCloudinaryUpload}
                          />
                          <strong>Drop 4:5 photos or click to browse</strong>
                          <span>JPG, PNG, WebP up to 10 MB • Multi-select supported</span>
                        </label>
                      </>
                    ) : null}

                    {photoUploadProgress !== null ? (
                      <div className="thrisus-studio-progress" aria-label="Uploading photos">
                        <div
                          className="thrisus-studio-progress__bar"
                          style={{ width: `${photoUploadProgress}%` }}
                        />
                      </div>
                    ) : null}

                    <div className="thrisus-studio-photo-grid">
                      {product.images
                        .filter((img) => img.role !== "cutout")
                        .map((img, idx) => (
                        <div key={img.id} className="thrisus-studio-photo-card">
                          <div className="thrisus-studio-photo-card__frame">
                            <Image
                              src={img.secureUrl}
                              alt={img.altText}
                              width={140}
                              height={175}
                            />
                            {img.role === "hero" || idx === 0 ? (
                              <span className="thrisus-studio-hero-badge">★ Primary Hero</span>
                            ) : null}
                          </div>
                          <div className="thrisus-studio-photo-card__actions">
                            <span className="thrisus-studio-cell-sub">{img.role}</span>
                            {canWrite ? (
                              <button
                                type="button"
                                disabled={busy}
                                className="thrisus-studio-mini-btn thrisus-studio-mini-btn--danger"
                                onClick={() => void handleDeleteImage(img.id)}
                              >
                                Remove
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section
                    className="thrisus-studio-media-panel"
                    data-testid="admin-tryon-cutout-studio"
                  >
                    <div className="thrisus-studio-media-panel__head">
                      <h3>Virtual Try-On Cutout Studio</h3>
                      <span className="thrisus-studio-cell-sub">Transparent RGBA PNG</span>
                    </div>

                    {(() => {
                      const activeCutout =
                        product.images.find((img) => img.role === "cutout") ?? null;
                      return (
                        <>
                          <div className="thrisus-studio-cutout-checkerboard">
                            {activeCutout ? (
                              <Image
                                src={activeCutout.secureUrl}
                                alt={activeCutout.altText}
                                width={180}
                                height={225}
                                className="thrisus-studio-cutout-img"
                              />
                            ) : (
                              <span className="thrisus-studio-cell-sub">
                                No Try-On Cutout Saved
                              </span>
                            )}
                          </div>

                          {cutoutProgress ? (
                            <div className="thrisus-studio-cutout-progress">
                              <div className="thrisus-studio-progress">
                                <div
                                  className="thrisus-studio-progress__bar"
                                  style={{ width: `${cutoutProgress.percent}%` }}
                                />
                              </div>
                              <span className="thrisus-studio-cell-sub">
                                {cutoutProgress.stage} ({cutoutProgress.percent}%)
                              </span>
                            </div>
                          ) : null}

                          {canWrite ? (
                            <div className="thrisus-studio-cutout-actions">
                              <button
                                type="button"
                                disabled={cutoutBusy || busy}
                                className="thrisus-studio-btn-primary"
                                onClick={() => void handleAutoExtractCutout()}
                                data-testid="admin-auto-extract-cutout-btn"
                              >
                                {cutoutBusy
                                  ? "Extracting..."
                                  : "✨ Auto-Extract Jewelry Cutout"}
                              </button>

                              <label className="thrisus-studio-mini-btn thrisus-studio-cutout-upload-label">
                                Upload Transparent PNG
                                <input
                                  type="file"
                                  accept="image/png"
                                  disabled={cutoutBusy || busy}
                                  className="thrisus-sr-only"
                                  onChange={handleManualCutoutChange}
                                  data-testid="admin-upload-cutout-input"
                                />
                              </label>

                              {activeCutout ? (
                                <button
                                  type="button"
                                  disabled={cutoutBusy || busy}
                                  className="thrisus-studio-mini-btn thrisus-studio-mini-btn--danger"
                                  onClick={() => void handleDeleteImage(activeCutout.id)}
                                >
                                  Remove Cutout
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </>
                      );
                    })()}
                  </section>

                  <section className="thrisus-studio-media-panel">
                    <div className="thrisus-studio-media-panel__head">
                      <h3>9:16 Sparkle Video Reel</h3>
                      <button
                        type="button"
                        className="thrisus-studio-mini-btn"
                        onClick={() => setShowVideoUrlInput((v) => !v)}
                      >
                        {showVideoUrlInput ? "Upload File" : "Paste URL instead"}
                      </button>
                    </div>

                    {sparkleReelUrl ? (
                      <div className="thrisus-studio-reel-frame">
                        <video
                          src={sparkleReelUrl}
                          controls
                          muted
                          loop
                          playsInline
                        />
                      </div>
                    ) : null}

                    {canWrite && !showVideoUrlInput ? (
                      <label
                        className={`thrisus-studio-dropzone ${
                          videoDragOver ? "thrisus-studio-dropzone--active" : ""
                        }`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setVideoDragOver(true);
                        }}
                        onDragLeave={() => setVideoDragOver(false)}
                        onDrop={handleVideoDrop}
                      >
                        <input
                          type="file"
                          accept="video/mp4,video/quicktime,video/webm"
                          onChange={handleVideoInputChange}
                        />
                        <strong>
                          {videoUploading
                            ? "Uploading 9:16 video to Cloudinary..."
                            : sparkleReelUrl
                            ? "Drop or click to replace 9:16 sparkle video"
                            : "Drop 9:16 video or click to browse"}
                        </strong>
                        <span>MP4, MOV, WebM up to 30 MB • Direct Cloudinary Reel</span>
                      </label>
                    ) : null}

                    {showVideoUrlInput ? (
                      <label className="thrisus-studio-field">
                        <span>9:16 Sparkle Reel Video URL</span>
                        <input
                          type="url"
                          disabled={!canWrite}
                          value={sparkleReelUrl}
                          onChange={(e) => setSparkleReelUrl(e.target.value)}
                          placeholder="https://res.cloudinary.com/.../sparkle-reel.mp4"
                        />
                      </label>
                    ) : null}

                    {canWrite && sparkleReelUrl ? (
                      <button
                        type="button"
                        disabled={busy}
                        className="thrisus-studio-mini-btn thrisus-studio-mini-btn--danger"
                        onClick={() => setSparkleReelUrl("")}
                      >
                        Clear Sparkle Video
                      </button>
                    ) : null}
                  </section>
                </div>
              </div>

              {/* Variant Matrix Editor */}
              <section className="thrisus-studio-section">
                <h3>Variant Matrix &amp; Stock</h3>
                <ul className="thrisus-studio-variant-list">
                  {product.variants.map((v) => {
                    const effectivePrice = v.priceOverridePaise ?? product.pricePaise;
                    const avail = Math.max(0, v.stockQuantity - v.reservedQuantity);
                    return (
                      <li key={v.id} className="thrisus-studio-variant-row">
                        <div>
                          <code>{v.sku}</code>
                          <div className="thrisus-studio-sub">
                            {[v.colorLabel, v.sizeLabel].filter(Boolean).join(" • ") ||
                              "Standard"}{" "}
                            • {formatInrFromPaise(effectivePrice)}
                          </div>
                        </div>
                        <div className="thrisus-studio-stock-stepper">
                          <button
                            type="button"
                            disabled={!canWrite || busy || avail <= 0}
                            onClick={() => void handleVariantStockDelta(v, -1)}
                          >
                            −
                          </button>
                          <strong className="thrisus-tabular">{avail}</strong>
                          <button
                            type="button"
                            disabled={!canWrite || busy}
                            onClick={() => void handleVariantStockDelta(v, 1)}
                          >
                            +
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {canWrite ? (
                  <form className="thrisus-studio-variant-add" onSubmit={handleAddVariant}>
                    <input
                      type="text"
                      required
                      value={newVarSku}
                      onChange={(e) => setNewVarSku(e.target.value)}
                      placeholder="SKU (e.g. TH-NEW-01)"
                    />
                    <input
                      type="text"
                      value={newVarFinish}
                      onChange={(e) => setNewVarFinish(e.target.value)}
                      placeholder="Finish (22K Gold)"
                    />
                    <input
                      type="text"
                      value={newVarSize}
                      onChange={(e) => setNewVarSize(e.target.value)}
                      placeholder="Size (2-4)"
                    />
                    <input
                      type="number"
                      value={newVarPrice}
                      onChange={(e) => setNewVarPrice(e.target.value)}
                      placeholder="Override Paise"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="thrisus-studio-outline-btn"
                    >
                      + Add SKU
                    </button>
                  </form>
                ) : null}
              </section>
            </>
          )}
        </div>
        {product ? (
          <footer className="thrisus-studio-drawer__footer">
            <button
              type="button"
              disabled={busy}
              className="thrisus-studio-outline-btn"
              onClick={onClose}
            >
              Cancel
            </button>
            {canWrite ? (
              <button
                type="submit"
                form="thrisus-studio-edit-form"
                disabled={busy}
                className="thrisus-studio-primary-btn"
              >
                {busy ? "Saving..." : "Save Specs & Publish State"}
              </button>
            ) : null}
          </footer>
        ) : null}
      </aside>
    </div>
  );
}
