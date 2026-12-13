"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { CloseIcon } from "@/components/ui/icons";
import type {
  AdminCategoryDTO,
  AdminProductDetailDTO,
  AdminVariantDTO,
} from "@/lib/admin/catalog-service";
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
  const [feedback, setFeedback] = useState<string | null>(null);

  // Core + Craft fields
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [occasion, setOccasion] = useState<"" | ProductOccasion>("");
  const [status, setStatus] = useState<CatalogStatus>("draft");
  const [mrpPaise, setMrpPaise] = useState("199900");
  const [pricePaise, setPricePaise] = useState("149900");
  const [weightGrams, setWeightGrams] = useState("");
  const [platingDisclosure, setPlatingDisclosure] = useState("");
  const [materialDisclosure, setMaterialDisclosure] = useState("");
  const [dimensionsText, setDimensionsText] = useState("");
  const [careInstructions, setCareInstructions] = useState("");
  const [claimsApproved, setClaimsApproved] = useState(false);
  const [sparkleReelUrl, setSparkleReelUrl] = useState("");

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
    setMrpPaise(String(p.mrpPaise));
    setPricePaise(String(p.pricePaise));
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
            mrpPaise: Number(mrpPaise),
            pricePaise: Number(pricePaise),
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

  async function handleCloudinaryUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !product || !canWrite) return;
    setBusy(true);
    setError(null);
    setFeedback(null);

    try {
      const signRes = await fetch("/api/media/sign-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          productId: product.id,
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
        setError(signJson.error?.message ?? "Unable to sign upload.");
        return;
      }

      const form = new FormData();
      form.append("file", file);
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
        setError("Cloudinary upload failed.");
        return;
      }
      const uploadedRaw: unknown = await uploadRes.json();
      const uploaded = uploadedRaw as {
        public_id: string;
        secure_url: string;
        width?: number;
        height?: number;
        bytes?: number;
      };

      const attachRes = await fetch(
        `/api/admin/catalog/products/${encodeURIComponent(product.id)}/images`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cloudinaryPublicId: uploaded.public_id,
            secureUrl: uploaded.secure_url,
            altText: uploadAltText.trim() || `${title} 4:5 studio view`,
            role: product.images.length === 0 ? "hero" : "detail",
            width: uploaded.width ?? null,
            height: uploaded.height ?? null,
            bytes: uploaded.bytes ?? file.size,
          }),
        }
      );
      const attachRaw: unknown = await attachRes.json();
      const attachJson = attachRaw as { ok?: boolean; error?: { message?: string } };
      if (!attachRes.ok || !attachJson.ok) {
        setError(attachJson.error?.message ?? "Unable to attach uploaded image.");
        return;
      }

      setUploadAltText("");
      setFeedback("4:5 Cloudinary media attached.");
      await refreshDetail();
      onSaved();
    } catch {
      setError("Network error during Cloudinary upload.");
    } finally {
      setBusy(false);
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: v.id,
          deltaQuantity: delta,
          reason: "Catalog Studio inline adjustment",
          idempotencyKey: buildDrawerIdemKey(`studio-${v.id}`),
        }),
      });
      const raw: unknown = await res.json();
      const json = raw as { ok?: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to adjust stock.");
        return;
      }
      setFeedback(`Updated stock for ${v.sku}.`);
      await refreshDetail();
      onSaved();
    } catch {
      setError("Network error while adjusting stock.");
    } finally {
      setBusy(false);
    }
  }

  const mrpNum = Number(mrpPaise) || 0;
  const priceNum = Number(pricePaise) || 0;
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
      <aside className="thrisus-studio-drawer">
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
            <p className="auth-alert auth-alert-error" role="alert">
              {error}
            </p>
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
              <form className="thrisus-studio-drawer__form" onSubmit={handleSaveProduct}>
                <h3>Core Details &amp; Pricing</h3>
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

                <div className="thrisus-studio-form-row">
                  <label className="thrisus-studio-field">
                    <span>Publish Status</span>
                    <select
                      disabled={!canWrite}
                      value={status}
                      onChange={(e) => setStatus(e.target.value as CatalogStatus)}
                    >
                      <option value="draft">Draft</option>
                      <option value="active">Published (Active)</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>

                  <div className="thrisus-studio-field">
                    <span>Discount Preview</span>
                    <div className="thrisus-studio-discount-pill">
                      {discountPct > 0 ? `${discountPct}% OFF` : "At MRP"}
                    </div>
                  </div>
                </div>

                <div className="thrisus-studio-form-row">
                  <label className="thrisus-studio-field">
                    <span>MRP (Paise)</span>
                    <input
                      type="number"
                      min={100}
                      disabled={!canWrite}
                      value={mrpPaise}
                      onChange={(e) => setMrpPaise(e.target.value)}
                    />
                  </label>
                  <label className="thrisus-studio-field">
                    <span>Selling Price (Paise)</span>
                    <input
                      type="number"
                      min={100}
                      disabled={!canWrite}
                      value={pricePaise}
                      onChange={(e) => setPricePaise(e.target.value)}
                    />
                  </label>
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

                {canWrite ? (
                  <button
                    type="submit"
                    disabled={busy}
                    className="thrisus-studio-primary-btn"
                  >
                    {busy ? "Saving..." : "Save Specs & Publish State"}
                  </button>
                ) : null}
              </form>

              {/* 4:5 Signed Cloudinary Media + Optional 9:16 Sparkle Reel */}
              <section className="thrisus-studio-section">
                <h3>4:5 Media &amp; 9:16 Sparkle Reel</h3>
                <div className="thrisus-studio-media-grid">
                  {product.images.map((img) => (
                    <div key={img.id} className="thrisus-studio-media-card">
                      <Image
                        src={img.secureUrl}
                        alt={img.altText}
                        width={96}
                        height={120}
                        className="thrisus-studio-thumb"
                      />
                      <span>{img.role}</span>
                    </div>
                  ))}
                </div>

                {canWrite ? (
                  <div className="thrisus-studio-upload-box">
                    <input
                      type="text"
                      value={uploadAltText}
                      onChange={(e) => setUploadAltText(e.target.value)}
                      placeholder="Alt text for new 4:5 photo"
                    />
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleCloudinaryUpload}
                    />
                  </div>
                ) : null}

                <label className="thrisus-studio-field">
                  <span>9:16 Sparkle Reel Video URL (Optional Preview)</span>
                  <input
                    type="url"
                    value={sparkleReelUrl}
                    onChange={(e) => setSparkleReelUrl(e.target.value)}
                    placeholder="https://res.cloudinary.com/.../sparkle-reel.mp4"
                  />
                </label>
              </section>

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
      </aside>
    </div>
  );
}
