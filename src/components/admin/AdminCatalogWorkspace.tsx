"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import type {
  AdminCategoryDTO,
  AdminProductSummaryDTO,
} from "@/lib/admin/catalog-service";
import type { CatalogStatus } from "@/types/database.types";

export interface AdminCatalogWorkspaceProps {
  canWrite: boolean;
  initialCategories: AdminCategoryDTO[];
  initialProducts: AdminProductSummaryDTO[];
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

export function AdminCatalogWorkspace({
  canWrite,
  initialCategories,
  initialProducts,
  pagination,
  filters,
}: AdminCatalogWorkspaceProps) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  const [categories, setCategories] = useState(initialCategories);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Quick Create Draft Product state
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newSku, setNewSku] = useState("");
  const [newCategoryId, setNewCategoryId] = useState(
    initialCategories[0]?.id ?? ""
  );
  const [newMrpPaise, setNewMrpPaise] = useState("199900");
  const [newPricePaise, setNewPricePaise] = useState("149900");

  // Category create/edit state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catOrder, setCatOrder] = useState("0");

  const handleCreateDraftProduct = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/admin/catalog/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          slug: newSlug,
          sku: newSku,
          categoryId: newCategoryId || null,
          mrpPaise: Number(newMrpPaise),
          pricePaise: Number(newPricePaise),
          status: "draft",
          claimsApproved: false,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        product?: AdminProductSummaryDTO;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.product) {
        setError(json.error?.message ?? "Unable to create draft product.");
        return;
      }

      setNotice("Draft product created. Opening editor for variants, images, and publish checks.");
      router.push(`/admin/catalog/${json.product.id}`);
      router.refresh();
    } catch {
      setError("Network error while creating draft product.");
    } finally {
      setBusy(false);
    }
  };

  const handleQuickStatus = async (
    productId: string,
    targetStatus: CatalogStatus
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/admin/catalog/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        product?: AdminProductSummaryDTO;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.product) {
        setError(json.error?.message ?? "Unable to update product status.");
        return;
      }

      setProducts((prev) =>
        prev.map((item) => (item.id === productId ? json.product! : item))
      );
      setNotice(`Product status updated to ${targetStatus}.`);
    } catch {
      setError("Network error while updating status.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const url = editingCatId
        ? `/api/admin/catalog/categories/${editingCatId}`
        : "/api/admin/catalog/categories";
      const res = await fetch(url, {
        method: editingCatId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName,
          slug: catSlug,
          displayOrder: Number(catOrder),
          active: true,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        category?: AdminCategoryDTO;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.category) {
        setError(json.error?.message ?? "Unable to save category.");
        return;
      }

      if (editingCatId) {
        setCategories((prev) =>
          prev.map((c) => (c.id === editingCatId ? json.category! : c))
        );
        setNotice("Category updated.");
      } else {
        setCategories((prev) => [...prev, json.category!]);
        setNotice("Category created.");
      }

      setEditingCatId(null);
      setCatName("");
      setCatSlug("");
      setCatOrder("0");
    } catch {
      setError("Network error while saving category.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCategoryActive = async (cat: AdminCategoryDTO) => {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/admin/catalog/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !cat.active }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        category?: AdminCategoryDTO;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.category) {
        setError(json.error?.message ?? "Unable to update category status.");
        return;
      }
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? json.category! : c))
      );
      setNotice(
        json.category.active ? "Category restored." : "Category archived."
      );
    } catch {
      setError("Network error while updating category.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="thrisus-admin-stack">
      {!canWrite ? (
        <p className="auth-alert auth-alert-success" role="status">
          Read-only access: only Owner and Catalog Manager roles can create, edit,
          publish, or archive catalog records.
        </p>
      ) : null}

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

      {/* Search & Filter Bar */}
      <section className="auth-card thrisus-admin-card" aria-labelledby="catalog-filter-heading">
        <h2 id="catalog-filter-heading">Filter Catalog</h2>
        <form method="GET" action="/admin/catalog" className="thrisus-admin-filter-form">
          <div className="auth-field">
            <label htmlFor="admin-cat-q">Search title, SKU, or slug</label>
            <input
              id="admin-cat-q"
              name="q"
              type="search"
              defaultValue={filters.q}
              placeholder="e.g. TH-SEED-001 or haram"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="admin-cat-status">Status</label>
            <select
              id="admin-cat-status"
              name="status"
              defaultValue={filters.status}
              className="thrisus-admin-select"
            >
              <option value="all">All statuses</option>
              <option value="active">Active (Published)</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div className="auth-field">
            <label htmlFor="admin-cat-category">Category</label>
            <select
              id="admin-cat-category"
              name="categoryId"
              defaultValue={filters.categoryId}
              className="thrisus-admin-select"
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} {!cat.active ? "(Archived)" : ""}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="smoke-action-link auth-submit">
            Apply Filters
          </button>
        </form>
      </section>

      {/* Products List (Mobile-friendly cards + Desktop table) */}
      <section className="auth-card thrisus-admin-card" aria-labelledby="admin-products-heading">
        <div className="thrisus-account-card__head">
          <h2 id="admin-products-heading">
            Products ({pagination.total})
          </h2>
          <span className="smoke-badge">
            Page {pagination.page} of {Math.max(1, pagination.totalPages)}
          </span>
        </div>

        {products.length === 0 ? (
          <p className="auth-lead" style={{ marginBottom: 0 }}>
            No products matched the selected filter.
          </p>
        ) : (
          <ul className="thrisus-admin-entity-list">
            {products.map((item) => (
              <li
                key={item.id}
                className="thrisus-admin-entity-row"
                data-testid={`admin-product-row-${item.slug}`}
              >
                <div className="thrisus-admin-entity-meta">
                  <strong>{item.title}</strong>
                  <p className="thrisus-admin-entity-sub">
                    <code>{item.sku}</code> • {item.categoryName ?? "Uncategorized"} •{" "}
                    {formatInrFromPaise(item.pricePaise)} (MRP{" "}
                    {formatInrFromPaise(item.mrpPaise)})
                  </p>
                  <div className="thrisus-admin-pill-list">
                    <span className="smoke-badge">{item.status}</span>
                    <span className="smoke-badge">
                      {item.claimsApproved ? "Claims approved" : "Claims pending"}
                    </span>
                  </div>
                </div>

                <div className="thrisus-address-card__actions">
                  <Link
                    href={`/admin/catalog/${item.id}`}
                    className="smoke-action-link"
                  >
                    {canWrite ? "Edit / Media" : "Inspect"}
                  </Link>
                  {canWrite && item.status !== "archived" ? (
                    <button
                      type="button"
                      className="auth-secondary-btn"
                      disabled={busy}
                      onClick={() => handleQuickStatus(item.id, "archived")}
                    >
                      Archive
                    </button>
                  ) : null}
                  {canWrite && item.status === "archived" ? (
                    <button
                      type="button"
                      className="auth-secondary-btn"
                      disabled={busy}
                      onClick={() => handleQuickStatus(item.id, "draft")}
                    >
                      Restore to Draft
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}

        {pagination.totalPages > 1 ? (
          <div className="thrisus-address-card__actions" style={{ marginTop: "1rem" }}>
            {pagination.page > 1 ? (
              <Link
                href={`/admin/catalog?page=${pagination.page - 1}&status=${filters.status}&q=${encodeURIComponent(filters.q)}&categoryId=${encodeURIComponent(filters.categoryId)}`}
                className="auth-secondary-btn"
              >
                Previous Page
              </Link>
            ) : null}
            {pagination.page < pagination.totalPages ? (
              <Link
                href={`/admin/catalog?page=${pagination.page + 1}&status=${filters.status}&q=${encodeURIComponent(filters.q)}&categoryId=${encodeURIComponent(filters.categoryId)}`}
                className="auth-secondary-btn"
              >
                Next Page
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>

      {canWrite ? (
        <div className="thrisus-account-grid">
          {/* Quick Create Draft Product */}
          <section className="auth-card thrisus-admin-card" aria-labelledby="new-product-heading">
            <h2 id="new-product-heading">Create Draft Product</h2>
            <p className="auth-lead">
              New products start as Draft until disclosures, approved claims,
              active variant, and image checks pass.
            </p>
            <form onSubmit={handleCreateDraftProduct} className="auth-form">
              <div className="auth-field">
                <label htmlFor="new-prod-title">Title</label>
                <input
                  id="new-prod-title"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Kundan Bridal Choker"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="new-prod-slug">Slug (lowercase hyphens)</label>
                <input
                  id="new-prod-slug"
                  required
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  placeholder="kundan-bridal-choker"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="new-prod-sku">SKU (uppercase)</label>
                <input
                  id="new-prod-sku"
                  required
                  value={newSku}
                  onChange={(e) => setNewSku(e.target.value.toUpperCase())}
                  placeholder="TH-CHOKER-101"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="new-prod-cat">Category</label>
                <select
                  id="new-prod-cat"
                  value={newCategoryId}
                  onChange={(e) => setNewCategoryId(e.target.value)}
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
                <label htmlFor="new-prod-mrp">MRP (integer paise)</label>
                <input
                  id="new-prod-mrp"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  required
                  value={newMrpPaise}
                  onChange={(e) => setNewMrpPaise(e.target.value)}
                />
              </div>

              <div className="auth-field">
                <label htmlFor="new-prod-price">Selling price (integer paise)</label>
                <input
                  id="new-prod-price"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  required
                  value={newPricePaise}
                  onChange={(e) => setNewPricePaise(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="smoke-action-link auth-submit"
                disabled={busy}
              >
                {busy ? "Creating..." : "Create Draft & Edit Details"}
              </button>
            </form>
          </section>

          {/* Categories CRUD */}
          <section className="auth-card thrisus-admin-card" aria-labelledby="categories-crud-heading">
            <h2 id="categories-crud-heading">Categories ({categories.length})</h2>
            <form onSubmit={handleSaveCategory} className="auth-form">
              <div className="auth-field">
                <label htmlFor="cat-name">Category name</label>
                <input
                  id="cat-name"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Temple Necklaces"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="cat-slug">Category slug</label>
                <input
                  id="cat-slug"
                  required
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="temple-necklaces"
                />
              </div>

              <div className="auth-field">
                <label htmlFor="cat-order">Display order</label>
                <input
                  id="cat-order"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={catOrder}
                  onChange={(e) => setCatOrder(e.target.value)}
                />
              </div>

              <div className="thrisus-address-card__actions">
                <button
                  type="submit"
                  className="smoke-action-link auth-submit"
                  disabled={busy}
                >
                  {editingCatId ? "Update Category" : "Create Category"}
                </button>
                {editingCatId ? (
                  <button
                    type="button"
                    className="auth-secondary-btn"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatName("");
                      setCatSlug("");
                      setCatOrder("0");
                    }}
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>

            <ul className="thrisus-admin-entity-list" style={{ marginTop: "1rem" }}>
              {categories.map((cat) => (
                <li key={cat.id} className="thrisus-admin-entity-row">
                  <div>
                    <strong>{cat.name}</strong>{" "}
                    <span className="smoke-badge">
                      {cat.active ? "Active" : "Archived"}
                    </span>
                    <p className="thrisus-admin-entity-sub">
                      /{cat.slug} • Order {cat.displayOrder}
                    </p>
                  </div>
                  <div className="thrisus-address-card__actions">
                    <button
                      type="button"
                      className="auth-secondary-btn"
                      onClick={() => {
                        setEditingCatId(cat.id);
                        setCatName(cat.name);
                        setCatSlug(cat.slug);
                        setCatOrder(String(cat.displayOrder));
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="auth-secondary-btn"
                      disabled={busy}
                      onClick={() => handleToggleCategoryActive(cat)}
                    >
                      {cat.active ? "Archive" : "Restore"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </div>
  );
}
