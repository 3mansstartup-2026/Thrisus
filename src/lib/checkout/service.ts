import "server-only";
import { cookies } from "next/headers";
import { PREVIEW_PRODUCT_DETAILS } from "@/components/pdp/preview-fixtures";
import { getCurrentSessionContext } from "@/lib/auth/session";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";
import {
  GUEST_CART_COOKIE_NAME,
  PREVIEW_CART_COOKIE_NAME,
  sha256Hex,
  signHmacToken,
  verifyHmacToken,
} from "./guest-token";
import {
  calculateServerQuote,
  cartAddItemSchema,
  cartUpdateItemSchema,
  checkoutQuoteRequestSchema,
  checkoutReserveRequestSchema,
  MAX_CART_DISTINCT_ITEMS,
  MAX_CART_LINE_QUANTITY,
  QUOTE_TTL_SECONDS,
  type CheckoutAddressInput,
  type PricedQuoteSourceItem,
  type ServerPromoRecord,
} from "./pricing";
import type {
  CartDTO,
  CartLineItemDTO,
  CheckoutQuoteDTO,
  CheckoutReservationDTO,
} from "./types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PREVIEW_RES_COOKIE_NAME = "thrisus_preview_res";

const PREVIEW_STOCK_BY_VARIANT: Record<string, number> = {
  "var-active-std": 10,
  "var-bridal-1": 4,
  "var-earring-std": 0,
  "var-bangle-24": 4,
  "var-bangle-26": 0,
};

const PREVIEW_PROMOS: Record<string, ServerPromoRecord> = {
  FESTIVE10: {
    id: "preview-promo-festive10",
    code: "FESTIVE10",
    discountType: "percent",
    discountValue: 10,
    maxDiscountPaise: 50_000,
    minOrderPaise: 100_000,
    startsAt: "2026-01-01T00:00:00Z",
    expiresAt: "2027-12-31T23:59:59Z",
    usedCount: 0,
    usageLimit: 50,
    perUserLimit: 1,
    userRedemptionsCount: 0,
    active: true,
  },
  EXPIRED20: {
    id: "preview-promo-expired20",
    code: "EXPIRED20",
    discountType: "percent",
    discountValue: 20,
    maxDiscountPaise: 50_000,
    minOrderPaise: 100_000,
    startsAt: "2026-01-01T00:00:00Z",
    expiresAt: "2026-02-01T00:00:00Z",
    usedCount: 0,
    usageLimit: 10,
    perUserLimit: 1,
    userRedemptionsCount: 0,
    active: true,
  },
};

export interface CookieMutation {
  name: string;
  value: string;
  maxAge: number;
}

export class CheckoutServiceError extends Error {
  constructor(
    public readonly code:
      | "VALIDATION_ERROR"
      | "EMPTY_CART"
      | "ITEM_UNAVAILABLE"
      | "INSUFFICIENT_STOCK"
      | "UNSERVICEABLE_PIN"
      | "PROMO_NOT_FOUND"
      | "PROMO_INACTIVE"
      | "PROMO_NOT_STARTED"
      | "PROMO_EXPIRED"
      | "PROMO_CAP_REACHED"
      | "PROMO_USER_LIMIT_REACHED"
      | "PROMO_PREPAID_ONLY"
      | "PROMO_FIRST_ORDER_ONLY"
      | "MIN_ORDER_NOT_MET"
      | "COD_INELIGIBLE"
      | "ADDRESS_NOT_FOUND"
      | "QUOTE_NOT_FOUND"
      | "STALE_QUOTE"
      | "QUOTE_ALREADY_RESERVED"
      | "FORBIDDEN"
      | "CONFLICT"
      | "UNAVAILABLE",
    message: string,
    public readonly status: number = 400,
    public readonly field?: string
  ) {
    super(message);
    this.name = "CheckoutServiceError";
  }
}

function emptyCart(ownerType: CartDTO["ownerType"], isPreviewMode: boolean): CartDTO {
  return {
    cartId: null,
    ownerType,
    isPreviewMode,
    items: [],
    totalQuantity: 0,
    subtotalPaise: 0,
    currency: "INR",
    warnings: [],
  };
}

interface PreviewCookieState {
  v: 1;
  items: Array<{ variantId: string; quantity: number }>;
  recentKeys: string[];
}

interface PreviewReservationState {
  v: 1;
  reservedByVariant: Record<string, number>;
  recentIdemKeys: Record<string, { quoteId: string; expiresAt: string; itemCount: number }>;
}

function findPreviewVariant(params: { variantId?: string; productId?: string }): PricedQuoteSourceItem | null {
  for (const product of Object.values(PREVIEW_PRODUCT_DETAILS)) {
    for (const variant of product.variants) {
      const matched =
        (params.variantId && variant.id === params.variantId) ||
        (!params.variantId && params.productId && product.id === params.productId && variant.inStock);
      if (matched) {
        const baseStock = variant.inStock ? (PREVIEW_STOCK_BY_VARIANT[variant.id] ?? 5) : 0;
        return {
          variantId: variant.id,
          productId: product.id,
          productSlug: product.slug,
          sku: variant.sku,
          title: product.title,
          sizeLabel: variant.sizeLabel,
          colorLabel: variant.colorLabel,
          unitPricePaise: variant.effectivePricePaise,
          mrpPaise: product.mrpPaise,
          quantity: 1,
          availableQuantity: baseStock,
          variantActive: true,
          productStatus: "active",
        };
      }
    }
    if (!params.variantId && params.productId && product.id === params.productId && product.variants[0]) {
      const v = product.variants[0];
      return {
        variantId: v.id,
        productId: product.id,
        productSlug: product.slug,
        sku: v.sku,
        title: product.title,
        sizeLabel: v.sizeLabel,
        colorLabel: v.colorLabel,
        unitPricePaise: v.effectivePricePaise,
        mrpPaise: product.mrpPaise,
        quantity: 1,
        availableQuantity: 0,
        variantActive: true,
        productStatus: "active",
      };
    }
  }
  return null;
}

async function readPreviewCartState(): Promise<PreviewCookieState> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PREVIEW_CART_COOKIE_NAME)?.value;
  const decoded = await verifyHmacToken(raw);
  if (!decoded) {
    return { v: 1, items: [], recentKeys: [] };
  }
  try {
    const parsed = JSON.parse(decoded) as Partial<PreviewCookieState>;
    if (parsed.v !== 1 || !Array.isArray(parsed.items)) {
      return { v: 1, items: [], recentKeys: [] };
    }
    const items = parsed.items
      .filter(
        (row): row is { variantId: string; quantity: number } =>
          typeof row?.variantId === "string" &&
          Number.isInteger(row?.quantity) &&
          row.quantity >= 1 &&
          row.quantity <= MAX_CART_LINE_QUANTITY
      )
      .slice(0, MAX_CART_DISTINCT_ITEMS);
    const recentKeys = Array.isArray(parsed.recentKeys)
      ? parsed.recentKeys.filter((k): k is string => typeof k === "string").slice(-15)
      : [];
    return { v: 1, items, recentKeys };
  } catch {
    return { v: 1, items: [], recentKeys: [] };
  }
}

async function buildPreviewCartCookie(state: PreviewCookieState): Promise<CookieMutation> {
  const value = await signHmacToken(JSON.stringify(state));
  return {
    name: PREVIEW_CART_COOKIE_NAME,
    value,
    maxAge: 60 * 60 * 24 * 14,
  };
}

async function readPreviewReservationState(): Promise<PreviewReservationState> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PREVIEW_RES_COOKIE_NAME)?.value;
  const decoded = await verifyHmacToken(raw);
  if (!decoded) {
    return { v: 1, reservedByVariant: {}, recentIdemKeys: {} };
  }
  try {
    const parsed = JSON.parse(decoded) as Partial<PreviewReservationState>;
    if (parsed.v !== 1) {
      return { v: 1, reservedByVariant: {}, recentIdemKeys: {} };
    }
    return {
      v: 1,
      reservedByVariant: parsed.reservedByVariant ?? {},
      recentIdemKeys: parsed.recentIdemKeys ?? {},
    };
  } catch {
    return { v: 1, reservedByVariant: {}, recentIdemKeys: {} };
  }
}

async function hydratePreviewCartDTO(
  state: PreviewCookieState,
  duplicate = false
): Promise<{ cart: CartDTO; sourceItems: PricedQuoteSourceItem[] }> {
  const resState = await readPreviewReservationState();
  const items: CartLineItemDTO[] = [];
  const sourceItems: PricedQuoteSourceItem[] = [];
  const warnings: string[] = [];

  for (const entry of state.items) {
    const resolved = findPreviewVariant({ variantId: entry.variantId });
    if (!resolved) {
      warnings.push("An unavailable item was skipped.");
      continue;
    }
    const previewHeld = resState.reservedByVariant[resolved.variantId] ?? 0;
    const availableQuantity = Math.max(0, resolved.availableQuantity - previewHeld);
    if (availableQuantity <= 0) {
      warnings.push(`${resolved.title} (${resolved.sku}) is currently out of stock.`);
    } else if (entry.quantity > availableQuantity) {
      warnings.push(
        `Only ${availableQuantity} unit(s) available for ${resolved.title} (${resolved.sku}).`
      );
    }
    const itemSource: PricedQuoteSourceItem = {
      ...resolved,
      quantity: entry.quantity,
      availableQuantity,
    };
    sourceItems.push(itemSource);
    items.push({
      variantId: resolved.variantId,
      productId: resolved.productId,
      productSlug: resolved.productSlug,
      sku: resolved.sku,
      title: resolved.title,
      sizeLabel: resolved.sizeLabel,
      colorLabel: resolved.colorLabel,
      unitPricePaise: resolved.unitPricePaise,
      mrpPaise: resolved.mrpPaise,
      lineTotalPaise: resolved.unitPricePaise * entry.quantity,
      quantity: entry.quantity,
      availableQuantity,
      inStock: availableQuantity >= entry.quantity,
    });
  }

  return {
    cart: {
      cartId: "preview-cart",
      ownerType: "preview",
      isPreviewMode: true,
      items,
      totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
      subtotalPaise: items.reduce((sum, i) => sum + i.lineTotalPaise, 0),
      currency: "INR",
      warnings,
      ...(duplicate ? { duplicate: true } : {}),
    },
    sourceItems,
  };
}

interface CartIdentity {
  userId: string | null;
  guestTokenHash: string | null;
  cookieMutations: CookieMutation[];
  cookiesToClear: string[];
}

async function resolveVerifiedGuestHashFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  const signedGuest = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value;
  const rawToken = await verifyHmacToken(signedGuest);
  if (!rawToken) return null;
  return sha256Hex(rawToken);
}

async function resolveCartIdentity(createGuestIfMissing: boolean): Promise<CartIdentity> {
  const session = await getCurrentSessionContext();
  const cookieStore = await cookies();
  const signedGuest = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value;
  const rawGuestToken = await verifyHmacToken(signedGuest);
  const guestTokenHash = rawGuestToken ? await sha256Hex(rawGuestToken) : null;

  if (session) {
    return {
      userId: session.user.id,
      guestTokenHash,
      cookieMutations: [],
      cookiesToClear: [],
    };
  }

  if (guestTokenHash) {
    return {
      userId: null,
      guestTokenHash,
      cookieMutations: [],
      cookiesToClear: [],
    };
  }

  if (!createGuestIfMissing) {
    return {
      userId: null,
      guestTokenHash: null,
      cookieMutations: [],
      cookiesToClear: [],
    };
  }

  const freshToken = crypto.randomUUID();
  const signedCookie = await signHmacToken(freshToken);
  const freshHash = await sha256Hex(freshToken);

  return {
    userId: null,
    guestTokenHash: freshHash,
    cookieMutations: [
      {
        name: GUEST_CART_COOKIE_NAME,
        value: signedCookie,
        maxAge: 60 * 60 * 24 * 14,
      },
    ],
    cookiesToClear: [],
  };
}

async function getOrCreateDbCart(
  identity: CartIdentity,
  createCartIfMissing: boolean
): Promise<{ cartId: string | null; clearedGuestCookie: boolean }> {
  const admin = createSupabaseAdminClient();
  let clearedGuestCookie = false;

  if (identity.userId) {
    const { data: userCart } = await admin
      .from("carts")
      .select("id")
      .eq("user_id", identity.userId)
      .eq("status", "active")
      .maybeSingle();

    let customerCartId = userCart?.id ?? null;

    if (!customerCartId && (createCartIfMissing || identity.guestTokenHash)) {
      const { data: created, error: createErr } = await admin
        .from("carts")
        .insert({ user_id: identity.userId, guest_token_hash: null, status: "active" })
        .select("id")
        .single();
      if (createErr || !created) {
        throw new CheckoutServiceError("UNAVAILABLE", "Unable to initialize customer bag.", 503);
      }
      customerCartId = created.id;
    }

    // Merge guest cart into customer cart once signed in
    if (customerCartId && identity.guestTokenHash) {
      const { data: guestCart } = await admin
        .from("carts")
        .select("id")
        .eq("guest_token_hash", identity.guestTokenHash)
        .eq("status", "active")
        .is("user_id", null)
        .maybeSingle();

      if (guestCart) {
        const [{ data: guestItems }, { data: existingItems }] = await Promise.all([
          admin.from("cart_items").select("variant_id, quantity").eq("cart_id", guestCart.id),
          admin.from("cart_items").select("variant_id, quantity").eq("cart_id", customerCartId),
        ]);

        const qtyMap = new Map((existingItems ?? []).map((i) => [i.variant_id, i.quantity]));
        for (const gi of guestItems ?? []) {
          const mergedQty = Math.min(
            MAX_CART_LINE_QUANTITY,
            (qtyMap.get(gi.variant_id) ?? 0) + gi.quantity
          );
          await admin.from("cart_items").upsert(
            { cart_id: customerCartId, variant_id: gi.variant_id, quantity: mergedQty },
            { onConflict: "cart_id,variant_id" }
          );
        }

        await admin.from("carts").update({ status: "merged" }).eq("id", guestCart.id);
      }
      clearedGuestCookie = true;
    }

    return { cartId: customerCartId, clearedGuestCookie };
  }

  if (!identity.guestTokenHash) {
    return { cartId: null, clearedGuestCookie: false };
  }

  const { data: guestCart } = await admin
    .from("carts")
    .select("id")
    .eq("guest_token_hash", identity.guestTokenHash)
    .eq("status", "active")
    .is("user_id", null)
    .maybeSingle();

  if (guestCart) {
    return { cartId: guestCart.id, clearedGuestCookie: false };
  }

  if (!createCartIfMissing) {
    return { cartId: null, clearedGuestCookie: false };
  }

  const { data: createdGuest, error: guestErr } = await admin
    .from("carts")
    .insert({ user_id: null, guest_token_hash: identity.guestTokenHash, status: "active" })
    .select("id")
    .single();

  if (guestErr || !createdGuest) {
    throw new CheckoutServiceError("UNAVAILABLE", "Unable to initialize guest bag.", 503);
  }

  return { cartId: createdGuest.id, clearedGuestCookie: false };
}

async function resolveDbVariant(params: {
  variantId?: string;
  productId?: string;
}): Promise<{
  variantId: string;
  productId: string;
  title: string;
  sku: string;
  availableQuantity: number;
}> {
  const admin = createSupabaseAdminClient();
  // Release expired holds first so accurate availability is observed
  await admin.rpc("release_expired_inventory_reservations");

  let variantRow: {
    id: string;
    product_id: string;
    sku: string;
    active: boolean;
  } | null = null;

  if (params.variantId) {
    if (!UUID_REGEX.test(params.variantId)) {
      throw new CheckoutServiceError("VALIDATION_ERROR", "Invalid variant identifier.", 400);
    }
    const { data } = await admin
      .from("product_variants")
      .select("id, product_id, sku, active")
      .eq("id", params.variantId)
      .maybeSingle();
    variantRow = data;
  } else if (params.productId) {
    if (!UUID_REGEX.test(params.productId)) {
      throw new CheckoutServiceError("VALIDATION_ERROR", "Invalid product identifier.", 400);
    }
    const { data: variants } = await admin
      .from("product_variants")
      .select("id, product_id, sku, active")
      .eq("product_id", params.productId)
      .eq("active", true)
      .order("created_at", { ascending: true })
      .limit(10);

    const candidateIds = (variants ?? []).map((v) => v.id);
    if (candidateIds.length > 0) {
      const { data: invs } = await admin
        .from("product_inventory")
        .select("variant_id, stock_quantity, reserved_quantity")
        .in("variant_id", candidateIds);
      const invMap = new Map((invs ?? []).map((i) => [i.variant_id, i]));
      variantRow =
        (variants ?? []).find((v) => {
          const inv = invMap.get(v.id);
          return inv ? inv.stock_quantity - inv.reserved_quantity > 0 : false;
        }) ??
        variants?.[0] ??
        null;
    }
  }

  if (!variantRow || !variantRow.active) {
    throw new CheckoutServiceError("ITEM_UNAVAILABLE", "Selected piece is unavailable.", 404);
  }

  const [{ data: product }, { data: inv }] = await Promise.all([
    admin
      .from("products")
      .select("id, title, status")
      .eq("id", variantRow.product_id)
      .maybeSingle(),
    admin
      .from("product_inventory")
      .select("stock_quantity, reserved_quantity")
      .eq("variant_id", variantRow.id)
      .maybeSingle(),
  ]);

  if (!product || product.status !== "active") {
    throw new CheckoutServiceError(
      "ITEM_UNAVAILABLE",
      "This piece is not currently published for purchase.",
      404
    );
  }

  const availableQuantity = Math.max(
    0,
    (inv?.stock_quantity ?? 0) - (inv?.reserved_quantity ?? 0)
  );

  return {
    variantId: variantRow.id,
    productId: product.id,
    title: product.title,
    sku: variantRow.sku,
    availableQuantity,
  };
}

async function hydrateDbCart(
  cartId: string,
  ownerType: "customer" | "guest",
  duplicate = false
): Promise<{ cart: CartDTO; sourceItems: PricedQuoteSourceItem[] }> {
  const admin = createSupabaseAdminClient();
  await admin.rpc("release_expired_inventory_reservations");

  const { data: rawItems, error } = await admin
    .from("cart_items")
    .select("variant_id, quantity")
    .eq("cart_id", cartId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new CheckoutServiceError("UNAVAILABLE", "Unable to load shopping bag.", 503);
  }

  const cartEntries = rawItems ?? [];
  if (cartEntries.length === 0) {
    return { cart: { ...emptyCart(ownerType, false), cartId, duplicate }, sourceItems: [] };
  }

  const variantIds = cartEntries.map((r) => r.variant_id);
  const [{ data: variants }, { data: invs }] = await Promise.all([
    admin
      .from("product_variants")
      .select("id, product_id, sku, size_label, color_label, price_override_paise, active")
      .in("id", variantIds),
    admin
      .from("product_inventory")
      .select("variant_id, stock_quantity, reserved_quantity")
      .in("variant_id", variantIds),
  ]);

  const productIds = Array.from(new Set((variants ?? []).map((v) => v.product_id)));
  const { data: products } =
    productIds.length > 0
      ? await admin
          .from("products")
          .select("id, slug, title, price_paise, mrp_paise, status")
          .in("id", productIds)
      : { data: [] };

  const variantMap = new Map((variants ?? []).map((v) => [v.id, v]));
  const invMap = new Map((invs ?? []).map((i) => [i.variant_id, i]));
  const productMap = new Map((products ?? []).map((p) => [p.id, p]));

  const items: CartLineItemDTO[] = [];
  const sourceItems: PricedQuoteSourceItem[] = [];
  const warnings: string[] = [];

  for (const row of cartEntries) {
    const v = variantMap.get(row.variant_id);
    const p = v ? productMap.get(v.product_id) : undefined;
    const inv = invMap.get(row.variant_id);
    if (!v || !p) {
      warnings.push("An unavailable item in your bag could not be loaded.");
      continue;
    }

    const availableQuantity = Math.max(
      0,
      (inv?.stock_quantity ?? 0) - (inv?.reserved_quantity ?? 0)
    );
    const unitPricePaise = v.price_override_paise ?? p.price_paise;
    const activeForSale = p.status === "active" && v.active;

    if (!activeForSale) {
      warnings.push(`${p.title} (${v.sku}) is no longer active for checkout.`);
    } else if (availableQuantity <= 0) {
      warnings.push(`${p.title} (${v.sku}) is currently out of stock.`);
    } else if (row.quantity > availableQuantity) {
      warnings.push(`Only ${availableQuantity} unit(s) available for ${p.title} (${v.sku}).`);
    }

    sourceItems.push({
      variantId: v.id,
      productId: p.id,
      productSlug: p.slug,
      sku: v.sku,
      title: p.title,
      sizeLabel: v.size_label,
      colorLabel: v.color_label,
      unitPricePaise,
      mrpPaise: p.mrp_paise,
      quantity: row.quantity,
      availableQuantity,
      variantActive: v.active,
      productStatus: p.status,
    });

    items.push({
      variantId: v.id,
      productId: p.id,
      productSlug: p.slug,
      sku: v.sku,
      title: p.title,
      sizeLabel: v.size_label,
      colorLabel: v.color_label,
      unitPricePaise,
      mrpPaise: p.mrp_paise,
      lineTotalPaise: unitPricePaise * row.quantity,
      quantity: row.quantity,
      availableQuantity,
      inStock: activeForSale && availableQuantity >= row.quantity,
    });
  }

  return {
    cart: {
      cartId,
      ownerType,
      isPreviewMode: false,
      items,
      totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
      subtotalPaise: items.reduce((sum, i) => sum + i.lineTotalPaise, 0),
      currency: "INR",
      warnings,
      ...(duplicate ? { duplicate: true } : {}),
    },
    sourceItems,
  };
}

export async function getCartSnapshotForPage(): Promise<CartDTO> {
  if (!hasPublicSupabaseEnv()) {
    const state = await readPreviewCartState();
    const { cart } = await hydratePreviewCartDTO(state);
    return cart;
  }

  const identity = await resolveCartIdentity(false);
  const { cartId } = await getOrCreateDbCart(identity, false);
  if (!cartId) {
    return emptyCart(identity.userId ? "customer" : "guest", false);
  }
  const { cart } = await hydrateDbCart(cartId, identity.userId ? "customer" : "guest");
  return cart;
}

export async function getCartWithCookies(): Promise<{
  cart: CartDTO;
  cookiesToSet: CookieMutation[];
  cookiesToClear: string[];
}> {
  if (!hasPublicSupabaseEnv()) {
    const state = await readPreviewCartState();
    const { cart } = await hydratePreviewCartDTO(state);
    return { cart, cookiesToSet: [], cookiesToClear: [] };
  }

  const identity = await resolveCartIdentity(false);
  const { cartId, clearedGuestCookie } = await getOrCreateDbCart(identity, false);
  const cookiesToClear = clearedGuestCookie ? [GUEST_CART_COOKIE_NAME] : [];
  if (!cartId) {
    return {
      cart: emptyCart(identity.userId ? "customer" : "guest", false),
      cookiesToSet: identity.cookieMutations,
      cookiesToClear,
    };
  }
  const { cart } = await hydrateDbCart(cartId, identity.userId ? "customer" : "guest");
  return { cart, cookiesToSet: identity.cookieMutations, cookiesToClear };
}

export async function addCartItem(rawInput: unknown): Promise<{
  cart: CartDTO;
  cookiesToSet: CookieMutation[];
  cookiesToClear: string[];
}> {
  const input = cartAddItemSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    const state = await readPreviewCartState();
    if (input.idempotencyKey && state.recentKeys.includes(input.idempotencyKey)) {
      const { cart } = await hydratePreviewCartDTO(state, true);
      return { cart, cookiesToSet: [], cookiesToClear: [] };
    }

    const resolved = findPreviewVariant({
      variantId: input.variantId,
      productId: input.productId,
    });
    if (!resolved) {
      throw new CheckoutServiceError("ITEM_UNAVAILABLE", "Selected piece was not found.", 404);
    }

    const existing = state.items.find((i) => i.variantId === resolved.variantId);
    const desiredQty = (existing?.quantity ?? 0) + input.quantity;
    if (resolved.availableQuantity <= 0 || desiredQty > resolved.availableQuantity) {
      throw new CheckoutServiceError(
        "INSUFFICIENT_STOCK",
        resolved.availableQuantity <= 0
          ? `${resolved.title} is currently out of stock.`
          : `Only ${resolved.availableQuantity} unit(s) available for ${resolved.title}.`,
        409
      );
    }
    if (desiredQty > MAX_CART_LINE_QUANTITY) {
      throw new CheckoutServiceError(
        "VALIDATION_ERROR",
        `Maximum ${MAX_CART_LINE_QUANTITY} units per item allowed.`,
        400
      );
    }
    if (!existing && state.items.length >= MAX_CART_DISTINCT_ITEMS) {
      throw new CheckoutServiceError(
        "VALIDATION_ERROR",
        `Bag cannot exceed ${MAX_CART_DISTINCT_ITEMS} distinct items.`,
        400
      );
    }

    const nextItems = existing
      ? state.items.map((i) =>
          i.variantId === resolved.variantId ? { ...i, quantity: desiredQty } : i
        )
      : [...state.items, { variantId: resolved.variantId, quantity: desiredQty }];

    const nextKeys = input.idempotencyKey
      ? [...state.recentKeys, input.idempotencyKey].slice(-15)
      : state.recentKeys;

    const nextState: PreviewCookieState = { v: 1, items: nextItems, recentKeys: nextKeys };
    const { cart } = await hydratePreviewCartDTO(nextState);
    const cookie = await buildPreviewCartCookie(nextState);
    return { cart, cookiesToSet: [cookie], cookiesToClear: [] };
  }

  const identity = await resolveCartIdentity(true);
  const { cartId, clearedGuestCookie } = await getOrCreateDbCart(identity, true);
  if (!cartId) {
    throw new CheckoutServiceError("UNAVAILABLE", "Unable to resolve bag.", 503);
  }
  const cookiesToClear = clearedGuestCookie ? [GUEST_CART_COOKIE_NAME] : [];
  const admin = createSupabaseAdminClient();
  const ownerType = identity.userId ? "customer" : "guest";

  if (input.idempotencyKey) {
    const { error: idemErr } = await admin
      .from("cart_mutation_idempotency")
      .insert({ idempotency_key: input.idempotencyKey, cart_id: cartId });
    if (idemErr?.code === "23505") {
      const { cart } = await hydrateDbCart(cartId, ownerType, true);
      return { cart, cookiesToSet: identity.cookieMutations, cookiesToClear };
    }
  }

  const resolved = await resolveDbVariant({
    variantId: input.variantId,
    productId: input.productId,
  });

  const { data: existingItem } = await admin
    .from("cart_items")
    .select("quantity")
    .eq("cart_id", cartId)
    .eq("variant_id", resolved.variantId)
    .maybeSingle();

  const desiredQty = (existingItem?.quantity ?? 0) + input.quantity;
  if (resolved.availableQuantity <= 0 || desiredQty > resolved.availableQuantity) {
    throw new CheckoutServiceError(
      "INSUFFICIENT_STOCK",
      resolved.availableQuantity <= 0
        ? `${resolved.title} (${resolved.sku}) is currently out of stock.`
        : `Only ${resolved.availableQuantity} unit(s) available for ${resolved.title} (${resolved.sku}).`,
      409
    );
  }
  if (desiredQty > MAX_CART_LINE_QUANTITY) {
    throw new CheckoutServiceError(
      "VALIDATION_ERROR",
      `Maximum ${MAX_CART_LINE_QUANTITY} units per item allowed.`,
      400
    );
  }

  await admin.from("cart_items").upsert(
    { cart_id: cartId, variant_id: resolved.variantId, quantity: desiredQty },
    { onConflict: "cart_id,variant_id" }
  );

  const { cart } = await hydrateDbCart(cartId, ownerType);
  return { cart, cookiesToSet: identity.cookieMutations, cookiesToClear };
}

export async function updateCartItemQuantity(
  variantId: string,
  rawInput: unknown
): Promise<{
  cart: CartDTO;
  cookiesToSet: CookieMutation[];
  cookiesToClear: string[];
}> {
  const input = cartUpdateItemSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    const state = await readPreviewCartState();
    if (input.idempotencyKey && state.recentKeys.includes(input.idempotencyKey)) {
      const { cart } = await hydratePreviewCartDTO(state, true);
      return { cart, cookiesToSet: [], cookiesToClear: [] };
    }

    if (input.quantity === 0) {
      const nextState: PreviewCookieState = {
        v: 1,
        items: state.items.filter((i) => i.variantId !== variantId),
        recentKeys: input.idempotencyKey
          ? [...state.recentKeys, input.idempotencyKey].slice(-15)
          : state.recentKeys,
      };
      const { cart } = await hydratePreviewCartDTO(nextState);
      return {
        cart,
        cookiesToSet: [await buildPreviewCartCookie(nextState)],
        cookiesToClear: [],
      };
    }

    const resolved = findPreviewVariant({ variantId });
    if (!resolved) {
      throw new CheckoutServiceError("ITEM_UNAVAILABLE", "Variant not found.", 404);
    }
    if (input.quantity > resolved.availableQuantity) {
      throw new CheckoutServiceError(
        "INSUFFICIENT_STOCK",
        `Only ${resolved.availableQuantity} unit(s) available for ${resolved.title}.`,
        409
      );
    }

    const hasItem = state.items.some((i) => i.variantId === variantId);
    const nextItems = hasItem
      ? state.items.map((i) => (i.variantId === variantId ? { ...i, quantity: input.quantity } : i))
      : [...state.items, { variantId, quantity: input.quantity }];
    const nextState: PreviewCookieState = {
      v: 1,
      items: nextItems,
      recentKeys: input.idempotencyKey
        ? [...state.recentKeys, input.idempotencyKey].slice(-15)
        : state.recentKeys,
    };
    const { cart } = await hydratePreviewCartDTO(nextState);
    return {
      cart,
      cookiesToSet: [await buildPreviewCartCookie(nextState)],
      cookiesToClear: [],
    };
  }

  if (!UUID_REGEX.test(variantId)) {
    throw new CheckoutServiceError("VALIDATION_ERROR", "Invalid variant identifier.", 400);
  }

  const identity = await resolveCartIdentity(false);
  const { cartId, clearedGuestCookie } = await getOrCreateDbCart(identity, false);
  const cookiesToClear = clearedGuestCookie ? [GUEST_CART_COOKIE_NAME] : [];
  if (!cartId) {
    throw new CheckoutServiceError("EMPTY_CART", "Shopping bag not found.", 404);
  }
  const admin = createSupabaseAdminClient();
  const ownerType = identity.userId ? "customer" : "guest";

  if (input.idempotencyKey) {
    const { error: idemErr } = await admin
      .from("cart_mutation_idempotency")
      .insert({ idempotency_key: input.idempotencyKey, cart_id: cartId });
    if (idemErr?.code === "23505") {
      const { cart } = await hydrateDbCart(cartId, ownerType, true);
      return { cart, cookiesToSet: identity.cookieMutations, cookiesToClear };
    }
  }

  if (input.quantity === 0) {
    await admin
      .from("cart_items")
      .delete()
      .eq("cart_id", cartId)
      .eq("variant_id", variantId);
  } else {
    const resolved = await resolveDbVariant({ variantId });
    if (input.quantity > resolved.availableQuantity) {
      throw new CheckoutServiceError(
        "INSUFFICIENT_STOCK",
        `Only ${resolved.availableQuantity} unit(s) available for ${resolved.title} (${resolved.sku}).`,
        409
      );
    }
    await admin.from("cart_items").upsert(
      { cart_id: cartId, variant_id: variantId, quantity: input.quantity },
      { onConflict: "cart_id,variant_id" }
    );
  }

  const { cart } = await hydrateDbCart(cartId, ownerType);
  return { cart, cookiesToSet: identity.cookieMutations, cookiesToClear };
}

export async function removeCartItem(variantId: string) {
  return updateCartItemQuantity(variantId, { quantity: 0 });
}

export async function clearCart(): Promise<{
  cart: CartDTO;
  cookiesToSet: CookieMutation[];
  cookiesToClear: string[];
}> {
  if (!hasPublicSupabaseEnv()) {
    const emptyState: PreviewCookieState = { v: 1, items: [], recentKeys: [] };
    return {
      cart: emptyCart("preview", true),
      cookiesToSet: [await buildPreviewCartCookie(emptyState)],
      cookiesToClear: [],
    };
  }

  const identity = await resolveCartIdentity(false);
  const { cartId, clearedGuestCookie } = await getOrCreateDbCart(identity, false);
  const cookiesToClear = clearedGuestCookie ? [GUEST_CART_COOKIE_NAME] : [];
  if (cartId) {
    const admin = createSupabaseAdminClient();
    await admin.from("cart_items").delete().eq("cart_id", cartId);
  }
  return {
    cart: emptyCart(identity.userId ? "customer" : "guest", false),
    cookiesToSet: identity.cookieMutations,
    cookiesToClear,
  };
}

function mapQuoteFailureField(code: string): string | undefined {
  if (code.startsWith("PROMO_") || code === "MIN_ORDER_NOT_MET") return "promoCode";
  if (code === "UNSERVICEABLE_PIN") return "postalCode";
  if (code === "COD_INELIGIBLE") return "paymentMethod";
  return undefined;
}

function quoteErrorStatus(code: string): number {
  if (code === "INSUFFICIENT_STOCK" || code === "ITEM_UNAVAILABLE") return 409;
  if (code === "PROMO_NOT_FOUND") return 400;
  return 400;
}

export async function createCheckoutQuote(rawInput: unknown): Promise<{
  quote: CheckoutQuoteDTO;
  cookiesToSet: CookieMutation[];
  cookiesToClear: string[];
}> {
  const input = checkoutQuoteRequestSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    if (input.savedAddressId) {
      throw new CheckoutServiceError(
        "ADDRESS_NOT_FOUND",
        "Saved addresses require a live customer session.",
        400,
        "address"
      );
    }
    if (!input.address) {
      throw new CheckoutServiceError(
        "VALIDATION_ERROR",
        "Complete the delivery address fields.",
        400,
        "address"
      );
    }

    const state = await readPreviewCartState();
    const { sourceItems } = await hydratePreviewCartDTO(state);
    const promo = input.promoCode ? PREVIEW_PROMOS[input.promoCode] ?? null : null;

    const calculated = calculateServerQuote({
      items: sourceItems,
      postalCode: input.address.postalCode,
      paymentMethod: input.paymentMethod,
      requestedPromoCode: input.promoCode,
      promoRecord: promo,
    });

    if (!calculated.ok) {
      throw new CheckoutServiceError(
        calculated.code,
        calculated.message,
        quoteErrorStatus(calculated.code),
        mapQuoteFailureField(calculated.code)
      );
    }

    const quoteId = `quote-${crypto.randomUUID()}`;
    const expiresAt = new Date(Date.now() + QUOTE_TTL_SECONDS * 1000).toISOString();
    const quoteHash = await sha256Hex(
      JSON.stringify({
        lineItems: calculated.quote.lineItems,
        totalPaise: calculated.quote.totalPaise,
        postalCode: input.address.postalCode,
        paymentMethod: calculated.quote.paymentMethod,
        promoCode: calculated.quote.promoCode,
      })
    );

    const quoteToken = await signHmacToken(
      JSON.stringify({
        v: 1,
        quoteId,
        quoteHash,
        expiresAt,
        paymentMethod: calculated.quote.paymentMethod,
        promoCode: calculated.quote.promoCode,
        codEligible: calculated.quote.codEligible,
        subtotalPaise: calculated.quote.subtotalPaise,
        discountPaise: calculated.quote.discountPaise,
        shippingPaise: calculated.quote.shippingPaise,
        codFeePaise: calculated.quote.codFeePaise,
        taxPaise: calculated.quote.taxPaise,
        totalPaise: calculated.quote.totalPaise,
        address: { ...input.address, country: "IN" },
        lineItems: calculated.quote.lineItems.map((li) => ({
          variantId: li.variantId,
          productId: li.productId,
          productSlug: li.productSlug,
          sku: li.sku,
          title: li.title,
          sizeLabel: li.sizeLabel,
          colorLabel: li.colorLabel,
          quantity: li.quantity,
          unitPricePaise: li.unitPricePaise,
          mrpPaise: li.mrpPaise,
          lineTotalPaise: li.lineTotalPaise,
        })),
      })
    );

    return {
      quote: {
        quoteId,
        quoteToken,
        cartId: "preview-cart",
        isPreviewMode: true,
        currency: "INR",
        status: "active",
        expiresAt,
        lineItems: calculated.quote.lineItems,
        subtotalPaise: calculated.quote.subtotalPaise,
        discountPaise: calculated.quote.discountPaise,
        promoCode: calculated.quote.promoCode,
        shippingPaise: calculated.quote.shippingPaise,
        codFeePaise: calculated.quote.codFeePaise,
        codFeePreviewPaise: calculated.quote.codFeePreviewPaise,
        taxPaise: calculated.quote.taxPaise,
        taxTreatment: calculated.quote.taxTreatment,
        totalPaise: calculated.quote.totalPaise,
        paymentMethod: calculated.quote.paymentMethod,
        codEligible: calculated.quote.codEligible,
        codIneligibleReason: calculated.quote.codIneligibleReason,
        pinPolicy: calculated.quote.pinPolicy,
        freeShippingThresholdPaise: calculated.quote.freeShippingThresholdPaise,
        address: { ...input.address, country: "IN" },
      },
      cookiesToSet: [],
      cookiesToClear: [],
    };
  }

  const identity = await resolveCartIdentity(false);
  const { cartId, clearedGuestCookie } = await getOrCreateDbCart(identity, false);
  const cookiesToClear = clearedGuestCookie ? [GUEST_CART_COOKIE_NAME] : [];
  if (!cartId) {
    throw new CheckoutServiceError("EMPTY_CART", "Your shopping bag is empty.", 400);
  }

  const ownerType = identity.userId ? "customer" : "guest";
  const { sourceItems } = await hydrateDbCart(cartId, ownerType);
  if (sourceItems.length === 0) {
    throw new CheckoutServiceError("EMPTY_CART", "Your shopping bag is empty.", 400);
  }

  let resolvedAddress: CheckoutAddressInput;
  if (input.savedAddressId) {
    if (!identity.userId) {
      throw new CheckoutServiceError(
        "FORBIDDEN",
        "Sign in required to select a saved address.",
        401,
        "address"
      );
    }
    const supabase = await createSupabaseServerClient();
    const { data: addr } = await supabase
      .from("addresses")
      .select("recipient_name, phone, line1, line2, city, state, postal_code")
      .eq("id", input.savedAddressId)
      .eq("user_id", identity.userId)
      .maybeSingle();

    if (!addr) {
      throw new CheckoutServiceError("ADDRESS_NOT_FOUND", "Saved address not found.", 404, "address");
    }
    resolvedAddress = {
      recipientName: addr.recipient_name,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2,
      city: addr.city,
      state: addr.state,
      postalCode: addr.postal_code,
    };
  } else if (input.address) {
    resolvedAddress = input.address;
  } else {
    throw new CheckoutServiceError("VALIDATION_ERROR", "Delivery address is required.", 400, "address");
  }

  const admin = createSupabaseAdminClient();
  let promoRecord: ServerPromoRecord | null = null;
  if (input.promoCode) {
    const { data: couponRow } = await admin
      .from("coupons")
      .select(
        "id, code, discount_type, discount_value, max_discount_paise, min_order_paise, payment_scope, first_order_only, starts_at, ends_at, used_count, usage_limit, is_active"
      )
      .eq("code", input.promoCode)
      .maybeSingle();

    if (couponRow) {
      let hasPriorOrders = false;
      if (couponRow.first_order_only && identity.userId) {
        const { count } = await admin
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("user_id", identity.userId)
          .neq("status", "cancelled");
        hasPriorOrders = (count ?? 0) > 0;
      }
      promoRecord = {
        id: couponRow.id,
        code: couponRow.code,
        discountType:
          couponRow.discount_type === "flat_paise" ? "fixed_paise" : "percent",
        discountValue: couponRow.discount_value,
        maxDiscountPaise: couponRow.max_discount_paise,
        minOrderPaise: couponRow.min_order_paise,
        startsAt: couponRow.starts_at,
        expiresAt: couponRow.ends_at,
        usedCount: couponRow.used_count,
        usageLimit: couponRow.usage_limit,
        perUserLimit: 999,
        userRedemptionsCount: 0,
        active: couponRow.is_active,
        paymentScope:
          couponRow.payment_scope === "PREPAID_ONLY" ? "PREPAID_ONLY" : "ALL",
        firstOrderOnly: couponRow.first_order_only,
        hasPriorOrders,
      };
    } else {
      const { data: promoRow } = await admin
        .from("promotions")
        .select(
          "id, code, discount_type, discount_value, max_discount_paise, min_order_paise, starts_at, expires_at, used_count, usage_limit, per_user_limit, active"
        )
        .eq("code", input.promoCode)
        .maybeSingle();

      if (promoRow) {
        let userRedemptionsCount = 0;
        if (identity.userId) {
          const { count } = await admin
            .from("promotion_redemptions")
            .select("id", { count: "exact", head: true })
            .eq("promotion_id", promoRow.id)
            .eq("user_id", identity.userId);
          userRedemptionsCount = count ?? 0;
        }
        promoRecord = {
          id: promoRow.id,
          code: promoRow.code,
          discountType:
            promoRow.discount_type === "fixed_paise" ? "fixed_paise" : "percent",
          discountValue: promoRow.discount_value,
          maxDiscountPaise: promoRow.max_discount_paise,
          minOrderPaise: promoRow.min_order_paise,
          startsAt: promoRow.starts_at,
          expiresAt: promoRow.expires_at,
          usedCount: promoRow.used_count,
          usageLimit: promoRow.usage_limit,
          perUserLimit: promoRow.per_user_limit,
          userRedemptionsCount,
          active: promoRow.active,
        };
      }
    }
  }

  const calculated = calculateServerQuote({
    items: sourceItems,
    postalCode: resolvedAddress.postalCode,
    paymentMethod: input.paymentMethod,
    requestedPromoCode: input.promoCode,
    promoRecord,
  });

  if (!calculated.ok) {
    throw new CheckoutServiceError(
      calculated.code,
      calculated.message,
      quoteErrorStatus(calculated.code),
      mapQuoteFailureField(calculated.code)
    );
  }

  const expiresAt = new Date(Date.now() + QUOTE_TTL_SECONDS * 1000).toISOString();
  const quoteHash = await sha256Hex(
    JSON.stringify({
      lineItems: calculated.quote.lineItems,
      totalPaise: calculated.quote.totalPaise,
      postalCode: resolvedAddress.postalCode,
      paymentMethod: calculated.quote.paymentMethod,
      promoCode: calculated.quote.promoCode,
    })
  );

  const { data: quoteRow, error: insertErr } = await admin
    .from("checkout_quotes")
    .insert({
      cart_id: cartId,
      user_id: identity.userId,
      guest_token_hash: identity.userId ? null : identity.guestTokenHash,
      postal_code: resolvedAddress.postalCode,
      payment_method: calculated.quote.paymentMethod,
      address_snapshot: { ...resolvedAddress, country: "IN" } as unknown as Json,
      line_items: calculated.quote.lineItems as unknown as Json,
      promo_code: calculated.quote.promoCode,
      currency: "INR",
      subtotal_paise: calculated.quote.subtotalPaise,
      discount_paise: calculated.quote.discountPaise,
      shipping_paise: calculated.quote.shippingPaise,
      cod_fee_paise: calculated.quote.codFeePaise,
      tax_paise: calculated.quote.taxPaise,
      total_paise: calculated.quote.totalPaise,
      cod_eligible: calculated.quote.codEligible,
      cod_ineligible_reason: calculated.quote.codIneligibleReason,
      quote_hash: quoteHash,
      status: "active",
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (insertErr || !quoteRow) {
    throw new CheckoutServiceError("UNAVAILABLE", "Unable to persist checkout quote.", 503);
  }

  return {
    quote: {
      quoteId: quoteRow.id,
      cartId,
      isPreviewMode: false,
      currency: "INR",
      status: "active",
      expiresAt,
      lineItems: calculated.quote.lineItems,
      subtotalPaise: calculated.quote.subtotalPaise,
      discountPaise: calculated.quote.discountPaise,
      promoCode: calculated.quote.promoCode,
      shippingPaise: calculated.quote.shippingPaise,
      codFeePaise: calculated.quote.codFeePaise,
      codFeePreviewPaise: calculated.quote.codFeePreviewPaise,
      taxPaise: calculated.quote.taxPaise,
      taxTreatment: calculated.quote.taxTreatment,
      totalPaise: calculated.quote.totalPaise,
      paymentMethod: calculated.quote.paymentMethod,
      codEligible: calculated.quote.codEligible,
      codIneligibleReason: calculated.quote.codIneligibleReason,
      pinPolicy: calculated.quote.pinPolicy,
      freeShippingThresholdPaise: calculated.quote.freeShippingThresholdPaise,
      address: { ...resolvedAddress, country: "IN" },
    },
    cookiesToSet: identity.cookieMutations,
    cookiesToClear,
  };
}

export async function reserveCheckoutQuoteInventory(rawInput: unknown): Promise<{
  reservation: CheckoutReservationDTO;
  cookiesToSet: CookieMutation[];
}> {
  const input = checkoutReserveRequestSchema.parse(rawInput);

  if (!hasPublicSupabaseEnv()) {
    const resState = await readPreviewReservationState();
    const existingIdem = resState.recentIdemKeys[input.idempotencyKey];
    if (existingIdem) {
      return {
        reservation: {
          quoteId: existingIdem.quoteId,
          status: "reserved",
          reservedExpiresAt: existingIdem.expiresAt,
          itemCount: existingIdem.itemCount,
          duplicate: true,
          isPreviewMode: true,
        },
        cookiesToSet: [],
      };
    }

    const decodedToken = await verifyHmacToken(input.quoteToken);
    if (!decodedToken) {
      throw new CheckoutServiceError(
        "STALE_QUOTE",
        "Quote signature is missing or invalid. Refresh your quote to continue.",
        409
      );
    }

    const parsedToken = JSON.parse(decodedToken) as {
      v: number;
      quoteId: string;
      expiresAt: string;
      lineItems: Array<{ variantId: string; quantity: number; unitPricePaise: number }>;
    };

    if (parsedToken.quoteId !== input.quoteId) {
      throw new CheckoutServiceError("FORBIDDEN", "Quote token mismatch.", 403);
    }
    if (Date.now() >= new Date(parsedToken.expiresAt).getTime()) {
      throw new CheckoutServiceError(
        "STALE_QUOTE",
        "Quote expired (15-minute window elapsed). Generate a fresh quote.",
        409
      );
    }

    const nextReserved = { ...resState.reservedByVariant };
    for (const item of parsedToken.lineItems) {
      const liveVariant = findPreviewVariant({ variantId: item.variantId });
      if (!liveVariant) {
        throw new CheckoutServiceError("ITEM_UNAVAILABLE", "Cart item no longer exists.", 409);
      }
      if (liveVariant.unitPricePaise !== item.unitPricePaise) {
        throw new CheckoutServiceError(
          "STALE_QUOTE",
          `Price updated for ${liveVariant.title}. Refresh quote to see updated total.`,
          409
        );
      }
      const alreadyHeld = nextReserved[item.variantId] ?? 0;
      if (liveVariant.availableQuantity - alreadyHeld < item.quantity) {
        throw new CheckoutServiceError(
          "INSUFFICIENT_STOCK",
          `Insufficient stock remaining for ${liveVariant.title}.`,
          409
        );
      }
      nextReserved[item.variantId] = alreadyHeld + item.quantity;
    }

    const nextResState: PreviewReservationState = {
      v: 1,
      reservedByVariant: nextReserved,
      recentIdemKeys: {
        ...resState.recentIdemKeys,
        [input.idempotencyKey]: {
          quoteId: parsedToken.quoteId,
          expiresAt: parsedToken.expiresAt,
          itemCount: parsedToken.lineItems.length,
        },
      },
    };
    const signedResCookie = await signHmacToken(JSON.stringify(nextResState));

    return {
      reservation: {
        quoteId: parsedToken.quoteId,
        status: "reserved",
        reservedExpiresAt: parsedToken.expiresAt,
        itemCount: parsedToken.lineItems.length,
        duplicate: false,
        isPreviewMode: true,
      },
      cookiesToSet: [
        {
          name: PREVIEW_RES_COOKIE_NAME,
          value: signedResCookie,
          maxAge: QUOTE_TTL_SECONDS,
        },
      ],
    };
  }

  if (!UUID_REGEX.test(input.quoteId)) {
    throw new CheckoutServiceError("VALIDATION_ERROR", "Invalid quote identifier.", 400);
  }

  const [session, guestHash] = await Promise.all([
    getCurrentSessionContext(),
    resolveVerifiedGuestHashFromCookies(),
  ]);
  const admin = createSupabaseAdminClient();

  const { data: quoteRow } = await admin
    .from("checkout_quotes")
    .select("id, user_id, guest_token_hash")
    .eq("id", input.quoteId)
    .maybeSingle();

  if (!quoteRow) {
    throw new CheckoutServiceError("QUOTE_NOT_FOUND", "Checkout quote not found.", 404);
  }

  const ownsCustomerQuote = Boolean(quoteRow.user_id && session?.user.id === quoteRow.user_id);
  const ownsGuestQuote = Boolean(
    !quoteRow.user_id && quoteRow.guest_token_hash && guestHash === quoteRow.guest_token_hash
  );
  if (!ownsCustomerQuote && !ownsGuestQuote) {
    throw new CheckoutServiceError(
      "FORBIDDEN",
      "You do not have permission to reserve stock for this quote.",
      403
    );
  }

  const { data, error } = await admin.rpc("reserve_quote_inventory_atomic", {
    p_quote_id: input.quoteId,
    p_idempotency_key: input.idempotencyKey,
    p_ttl_seconds: QUOTE_TTL_SECONDS,
  });

  if (error) {
    const msg = error.message ?? "";
    if (msg.includes("QUOTE_EXPIRED") || msg.includes("PRICE_CHANGED")) {
      throw new CheckoutServiceError(
        "STALE_QUOTE",
        msg.includes("PRICE_CHANGED")
          ? "Catalog prices updated since your quote was created. Refresh your quote."
          : "Quote expired. Generate a fresh checkout quote to proceed.",
        409
      );
    }
    if (msg.includes("INSUFFICIENT_STOCK") || msg.includes("ITEM_UNAVAILABLE")) {
      throw new CheckoutServiceError(
        "INSUFFICIENT_STOCK",
        "Insufficient stock remaining for one or more items. Refresh your bag.",
        409
      );
    }
    if (error.code === "23505" || msg.includes("QUOTE_ALREADY_RESERVED")) {
      throw new CheckoutServiceError(
        "QUOTE_ALREADY_RESERVED",
        "Stock is already reserved for this quote. Generate a new quote if you changed items.",
        409
      );
    }
    if (error.code === "P0002" || msg.includes("QUOTE_NOT_FOUND")) {
      throw new CheckoutServiceError("QUOTE_NOT_FOUND", "Checkout quote not found.", 404);
    }
    throw new CheckoutServiceError("UNAVAILABLE", "Unable to reserve inventory.", 503);
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new CheckoutServiceError("UNAVAILABLE", "Reservation returned empty response.", 503);
  }

  return {
    reservation: {
      quoteId: row.quote_id,
      status: "reserved",
      reservedExpiresAt: row.reserved_expires_at,
      itemCount: row.item_count,
      duplicate: Boolean(row.duplicate),
      isPreviewMode: false,
    },
    cookiesToSet: [],
  };
}
