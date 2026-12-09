"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import type {
  AdminCategoryDTO,
  AdminProductDetailDTO,
} from "@/lib/admin/catalog-service";
import type { CatalogStatus } from "@/types/database.types";

export interface AdminProductEditorClientProps {
  canWrite: boolean;
  categories: AdminCategoryDTO[];
  initialProduct: AdminProductDetailDTO;
}

export function AdminProductEditorClient({
  canWrite,
  categories,
  initialProduct,
}: AdminProductEditorClientProps) {
  const [product, setProduct] = useState(initialProduct);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Editable fields
  const [title, setTitle] = useState(initialProduct.title);
  const [slug, setSlug] = useState(initialProduct.slug);
  const [sku, setSku] = useState(initialProduct.sku);
  const [categoryId, setCategoryId] = useState(initialProduct.categoryId ?? "");
  const [description, setDescription] = useState(initialProduct.description ?? "");
  const [materialDisclosure, setMaterialDisclosure] = useState(
    initialProduct.materialDisclosure ?? ""
  );
  const [platingDisclosure, setPlatingDisclosure] = useState(
    initialProduct.platingDisclosure ?? ""
  );
  const [careInstructions, setCareInstructions] = useState(
    initialProduct.careInstructions ?? ""
  );
  const [claimsApproved, setClaimsApproved] = useState(
    initialProduct.claimsApproved
  );
  const [mrpPaise, setMrpPaise] = useState(String(initialProduct.mrpPaise));
  const [pricePaise, setPricePaise] = useState(String(initialProduct.pricePaise));
  const [occasion, setOccasion] = useState(initialProduct.occasion ?? "");
  const [primaryColor, setPrimaryColor] = useState(
    initialProduct.primaryColor ?? ""
  );
  const [badgeLabel, setBadgeLabel] = useState(initialProduct.badgeLabel ?? "");
  const [seoTitle, setSeoTitle] = useState(initialProduct.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(
    initialProduct.seoDescription ?? ""
  );

  // Variant creation form
  const [varSku, setVarSku] = useState("");
  const [varSize, setVarSize] = useState("");
  const [varColor, setVarColor] = useState("");
  const [varStock, setVarStock] = useState("5");

  // Image upload / attach state
  const [altText, setAltText] = useState("");
  const [manualPublicId, setManualPublicId] = useState("");
  const [manualSecureUrl, setManualSecureUrl] = useState("");

  const refreshDetail = async () => {
    const res = await fetch(`/api/admin/catalog/products/${product.id}`, {
      cache: "no-store",
    });
    const json = (await res.json()) as {
      ok: boolean;
      product?: AdminProductDetailDTO;
    };
    if (res.ok && json.ok && json.product) {
      setProduct(json.product);
    }
  };

  const handleSaveProduct = async (
    e: FormEvent,
    overrideStatus?: CatalogStatus
  ) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    const targetStatus = overrideStatus ?? product.status;

    try {
      const res = await fetch(`/api/admin/catalog/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: categoryId || null,
          slug,
          sku,
          title,
          description: description || null,
          materialDisclosure: materialDisclosure || null,
          platingDisclosure: platingDisclosure || null,
          careInstructions: careInstructions || null,
          claimsApproved,
          mrpPaise: Number(mrpPaise),
          pricePaise: Number(pricePaise),
          status: targetStatus,
          occasion: occasion || null,
          primaryColor: primaryColor || null,
          badgeLabel: badgeLabel || null,
          seoTitle: seoTitle || null,
          seoDescription: seoDescription || null,
          featuredRank: product.featuredRank,
          weightGrams: product.weightGrams,
          dimensionsText: product.dimensionsText,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        product?: AdminProductDetailDTO;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.product) {
        setError(json.error?.message ?? "Unable to save product.");
        return;
      }
      setProduct(json.product);
      setNotice(`Product saved (${json.product.status}).`);
    } catch {
      setError("Network error while saving product.");
    } finally {
      setBusy(false);
    }
  };

  const handleStatusTransition = async (targetStatus: CatalogStatus) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/catalog/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        product?: AdminProductDetailDTO;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.product) {
        setError(json.error?.message ?? "Status update failed.");
        return;
      }
      setProduct(json.product);
      setNotice(`Product status updated to ${targetStatus}.`);
    } catch {
      setError("Network error while changing status.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddVariant = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(
        `/api/admin/catalog/products/${product.id}/variants`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sku: varSku,
            sizeLabel: varSize || null,
            colorLabel: varColor || null,
            initialStockQuantity: Number(varStock),
            active: true,
          }),
        }
      );
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to add variant.");
        return;
      }
      setVarSku("");
      setVarSize("");
      setVarColor("");
      await refreshDetail();
      setNotice("Variant added.");
    } catch {
      setError("Network error while adding variant.");
    } finally {
      setBusy(false);
    }
  };

  const handleSignedFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBusy(true);
    setError(null);
    setNotice(null);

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
      const signJson = (await signRes.json()) as {
        ok: boolean;
        upload?: {
          apiKey: string;
          timestamp: number;
          folder: string;
          allowedFormats: string;
          signature: string;
          uploadUrl: string;
        };
        error?: { message: string };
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
      const uploaded = (await uploadRes.json()) as {
        public_id: string;
        secure_url: string;
        width?: number;
        height?: number;
        bytes?: number;
      };

      const attachRes = await fetch(
        `/api/admin/catalog/products/${product.id}/images`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cloudinaryPublicId: uploaded.public_id,
            secureUrl: uploaded.secure_url,
            altText: altText.trim() || `${title} product photo`,
            role: product.images.length === 0 ? "hero" : "detail",
            width: uploaded.width ?? null,
            height: uploaded.height ?? null,
            bytes: uploaded.bytes ?? file.size,
          }),
        }
      );
      const attachJson = (await attachRes.json()) as {
        ok: boolean;
        error?: { message: string };
      };
      if (!attachRes.ok || !attachJson.ok) {
        setError(attachJson.error?.message ?? "Unable to attach uploaded image.");
        return;
      }

      setAltText("");
      await refreshDetail();
      setNotice("Signed Cloudinary upload verified and attached.");
    } catch {
      setError("Upload failed before completion.");
    } finally {
      setBusy(false);
    }
  };

  const handleAttachManualAsset = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(
        `/api/admin/catalog/products/${product.id}/images`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cloudinaryPublicId: manualPublicId,
            secureUrl: manualSecureUrl,
            altText: altText.trim() || `${title} product photo`,
            role: product.images.length === 0 ? "hero" : "detail",
          }),
        }
      );
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to attach Cloudinary asset.");
        return;
      }
      setManualPublicId("");
      setManualSecureUrl("");
      setAltText("");
      await refreshDetail();
      setNotice("Validated Cloudinary asset attached.");
    } catch {
      setError("Network error while attaching asset.");
    } finally {
      setBusy(false);
    }
  };

  const handleMoveImage = async (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= product.images.length) return;

    const reordered = [...product.images];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(nextIndex, 0, moved);

    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(
        `/api/admin/catalog/products/${product.id}/images`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageIds: reordered.map((img) => img.id) }),
        }
      );
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to reorder images.");
        return;
      }
      await refreshDetail();
      setNotice("Image order updated (first image is Hero).");
    } catch {
      setError("Network error while reordering images.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveImage = async (imageId: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/catalog/products/${product.id}/images?imageId=${encodeURIComponent(
          imageId
        )}`,
        { method: "DELETE" }
      );
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? "Unable to remove image.");
        return;
      }
      await refreshDetail();
      setNotice("Image removed.");
    } catch {
      setError("Network error while removing image.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="thrisus-admin-stack">
      <div className="thrisus-account-header">
        <div>
          <Link href="/admin/catalog" className="thrisus-link-btn">
            ← Back to Catalog
          </Link>
          <h1 style={{ marginTop: "0.5rem" }}>{product.title}</h1>
          <p className="auth-lead">
            <code>{product.sku}</code> • Status:{" "}
            <strong data-testid="admin-product-status">{product.status}</strong>
          </p>
        </div>

        {canWrite ? (
          <div className="thrisus-address-card__actions">
            <button
              type="button"
              className="smoke-action-link"
              disabled={busy}
              onClick={() => handleStatusTransition("active")}
              data-testid="admin-publish-btn"
            >
              Publish
            </button>
            <button
              type="button"
              className="auth-secondary-btn"
              disabled={busy}
              onClick={() => handleStatusTransition("draft")}
            >
              Set Draft
            </button>
            <button
              type="button"
              className="auth-secondary-btn"
              disabled={busy}
              onClick={() => handleStatusTransition("archived")}
            >
              Archive
            </button>
          </div>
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

      <div className="thrisus-account-grid">
        {/* Product Core, Content, Disclosures & SEO Form */}
        <section className="auth-card thrisus-admin-card" aria-labelledby="edit-prod-heading">
          <h2 id="edit-prod-heading">Content, Disclosures &amp; SEO</h2>
          <form onSubmit={(e) => handleSaveProduct(e)} className="auth-form">
            <div className="auth-field">
              <label htmlFor="edit-title">Title</label>
              <input
                id="edit-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                readOnly={!canWrite}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-slug">Slug</label>
              <input
                id="edit-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                readOnly={!canWrite}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-sku">SKU</label>
              <input
                id="edit-sku"
                value={sku}
                onChange={(e) => setSku(e.target.value.toUpperCase())}
                readOnly={!canWrite}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-category">Category</label>
              <select
                id="edit-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={!canWrite}
                className="thrisus-admin-select"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="edit-mrp">MRP (paise)</label>
              <input
                id="edit-mrp"
                type="number"
                inputMode="numeric"
                value={mrpPaise}
                onChange={(e) => setMrpPaise(e.target.value)}
                readOnly={!canWrite}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-price">Selling Price (paise)</label>
              <input
                id="edit-price"
                type="number"
                inputMode="numeric"
                value={pricePaise}
                onChange={(e) => setPricePaise(e.target.value)}
                readOnly={!canWrite}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-occasion">Occasion</label>
              <select
                id="edit-occasion"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                disabled={!canWrite}
                className="thrisus-admin-select"
              >
                <option value="">None</option>
                <option value="bridal">Bridal</option>
                <option value="festive">Festive</option>
                <option value="daily">Daily</option>
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="edit-badge">Badge</label>
              <select
                id="edit-badge"
                value={badgeLabel}
                onChange={(e) => setBadgeLabel(e.target.value)}
                disabled={!canWrite}
                className="thrisus-admin-select"
              >
                <option value="">None</option>
                <option value="new">New</option>
                <option value="bestseller">Bestseller</option>
                <option value="limited">Limited</option>
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="edit-color">Primary color</label>
              <input
                id="edit-color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                readOnly={!canWrite}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-desc">Description</label>
              <textarea
                id="edit-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                readOnly={!canWrite}
                className="thrisus-admin-textarea"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-material">Material disclosure (client-verified)</label>
              <input
                id="edit-material"
                value={materialDisclosure}
                onChange={(e) => setMaterialDisclosure(e.target.value)}
                readOnly={!canWrite}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-plating">Plating / finish disclosure</label>
              <input
                id="edit-plating"
                value={platingDisclosure}
                onChange={(e) => setPlatingDisclosure(e.target.value)}
                readOnly={!canWrite}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-care">Care instructions</label>
              <textarea
                id="edit-care"
                rows={2}
                value={careInstructions}
                onChange={(e) => setCareInstructions(e.target.value)}
                readOnly={!canWrite}
                className="thrisus-admin-textarea"
              />
            </div>

            <label className="thrisus-checkbox-row" htmlFor="edit-claims-approved">
              <input
                id="edit-claims-approved"
                type="checkbox"
                checked={claimsApproved}
                onChange={(e) => setClaimsApproved(e.target.checked)}
                disabled={!canWrite}
              />
              <span>Product material &amp; plating claims approved by client</span>
            </label>

            <div className="auth-field">
              <label htmlFor="edit-seo-title">SEO Title</label>
              <input
                id="edit-seo-title"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                readOnly={!canWrite}
                maxLength={120}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="edit-seo-desc">SEO Description</label>
              <textarea
                id="edit-seo-desc"
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                readOnly={!canWrite}
                maxLength={320}
                className="thrisus-admin-textarea"
              />
            </div>

            {canWrite ? (
              <button
                type="submit"
                className="smoke-action-link auth-submit"
                disabled={busy}
              >
                {busy ? "Saving..." : "Save Product Details"}
              </button>
            ) : null}
          </form>
        </section>

        {/* Safe Preview, Variants & Images */}
        <div className="thrisus-admin-stack">
          <section className="auth-card thrisus-admin-card" aria-labelledby="safe-preview-heading">
            <h2 id="safe-preview-heading">Safe Storefront Preview</h2>
            <p className="auth-lead">
              Displays how this product renders publicly once published (never
              visible on storefront while Draft or Archived).
            </p>
            <div className="thrisus-admin-preview-box">
              <strong>{title || "Untitled Product"}</strong>
              <p className="thrisus-admin-entity-sub">
                {formatInrFromPaise(Number(pricePaise) || 0)} (MRP{" "}
                {formatInrFromPaise(Number(mrpPaise) || 0)})
              </p>
              <p className="thrisus-admin-entity-sub">
                Variants: {product.variants.filter((v) => v.active).length} active •
                Images: {product.images.length}
              </p>
            </div>
          </section>

          <section className="auth-card thrisus-admin-card" aria-labelledby="variants-heading">
            <h2 id="variants-heading">Variants ({product.variants.length})</h2>
            <ul className="thrisus-admin-entity-list">
              {product.variants.map((v) => (
                <li key={v.id} className="thrisus-admin-entity-row">
                  <div>
                    <code>{v.sku}</code> • {v.sizeLabel ?? "Standard"}{" "}
                    {v.colorLabel ? `(${v.colorLabel})` : ""}
                    <p className="thrisus-admin-entity-sub">
                      Stock: {v.stockQuantity} (Reserved: {v.reservedQuantity}) •{" "}
                      {v.active ? "Active" : "Inactive"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            {canWrite ? (
              <form
                onSubmit={handleAddVariant}
                className="auth-form"
                style={{ marginTop: "1rem" }}
              >
                <div className="auth-field">
                  <label htmlFor="var-sku">New variant SKU</label>
                  <input
                    id="var-sku"
                    required
                    value={varSku}
                    onChange={(e) => setVarSku(e.target.value.toUpperCase())}
                    placeholder="TH-CHOKER-101-STD"
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="var-size">Size label</label>
                  <input
                    id="var-size"
                    value={varSize}
                    onChange={(e) => setVarSize(e.target.value)}
                    placeholder="Adjustable"
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="var-color">Color label</label>
                  <input
                    id="var-color"
                    value={varColor}
                    onChange={(e) => setVarColor(e.target.value)}
                    placeholder="Antique Gold"
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="var-stock">Initial stock quantity</label>
                  <input
                    id="var-stock"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={varStock}
                    onChange={(e) => setVarStock(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="auth-secondary-btn"
                  disabled={busy}
                >
                  Add Variant
                </button>
              </form>
            ) : null}
          </section>

          <section className="auth-card thrisus-admin-card" aria-labelledby="images-heading">
            <h2 id="images-heading">
              Product Images &amp; Order ({product.images.length})
            </h2>

            <ul className="thrisus-admin-entity-list">
              {product.images.map((img, idx) => (
                <li key={img.id} className="thrisus-admin-entity-row">
                  <div className="thrisus-admin-img-meta">
                    <Image
                      src={img.secureUrl}
                      alt={img.altText}
                      width={64}
                      height={80}
                      className="thrisus-wishlist-item__img"
                    />
                    <div>
                      <span className="smoke-badge">
                        {idx === 0 ? "Hero (#1)" : `Detail (#${idx + 1})`}
                      </span>
                      <p className="thrisus-admin-entity-sub">{img.altText}</p>
                    </div>
                  </div>
                  {canWrite ? (
                    <div className="thrisus-address-card__actions">
                      <button
                        type="button"
                        className="auth-secondary-btn"
                        disabled={busy || idx === 0}
                        onClick={() => handleMoveImage(idx, -1)}
                      >
                        Move Up
                      </button>
                      <button
                        type="button"
                        className="auth-secondary-btn"
                        disabled={busy || idx === product.images.length - 1}
                        onClick={() => handleMoveImage(idx, 1)}
                      >
                        Move Down
                      </button>
                      <button
                        type="button"
                        className="auth-secondary-btn thrisus-btn-danger"
                        disabled={busy}
                        onClick={() => handleRemoveImage(img.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>

            {canWrite ? (
              <div className="auth-form" style={{ marginTop: "1rem" }}>
                <div className="auth-field">
                  <label htmlFor="img-alt">Alt text (required for accessibility)</label>
                  <input
                    id="img-alt"
                    value={altText}
                    onChange={(e) => setAltText(e.target.value)}
                    placeholder="Front view of gold-tone choker"
                  />
                </div>

                <div className="auth-field">
                  <label htmlFor="img-signed-upload">
                    Signed Cloudinary Upload (JPEG/PNG/WebP/AVIF, max 5 MB)
                  </label>
                  <input
                    id="img-signed-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handleSignedFileUpload}
                    disabled={busy}
                  />
                </div>

                <form onSubmit={handleAttachManualAsset} className="auth-form">
                  <div className="auth-field">
                    <label htmlFor="img-public-id">
                      Or attach validated Cloudinary public_id
                    </label>
                    <input
                      id="img-public-id"
                      value={manualPublicId}
                      onChange={(e) => setManualPublicId(e.target.value)}
                      placeholder="thrisus/dev/products/sample"
                    />
                  </div>
                  <div className="auth-field">
                    <label htmlFor="img-secure-url">Cloudinary HTTPS URL</label>
                    <input
                      id="img-secure-url"
                      type="url"
                      value={manualSecureUrl}
                      onChange={(e) => setManualSecureUrl(e.target.value)}
                      placeholder="https://res.cloudinary.com/demo/image/upload/sample.jpg"
                    />
                  </div>
                  <button
                    type="submit"
                    className="auth-secondary-btn"
                    disabled={busy}
                  >
                    Attach Validated Cloudinary Asset
                  </button>
                </form>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
