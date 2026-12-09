import "server-only";
import {
  mapProductToCardDTO,
  type RawCategoryRow,
  type RawProductImageRow,
  type RawProductRow,
  type RawProductVariantRow,
} from "@/lib/catalog/mappers";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AddressRow } from "@/types/database.types";
import {
  addressIdSchema,
  addressInputSchema,
  wishlistProductSchema,
  type AddressInput,
} from "./schemas";
import type {
  CustomerAddressDTO,
  CustomerOrderSummaryDTO,
  CustomerWishlistItemDTO,
} from "./types";

function mapAddressRow(row: AddressRow): CustomerAddressDTO {
  return {
    id: row.id,
    recipientName: row.recipient_name,
    phone: row.phone,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    country: row.country,
    isDefault: row.is_default,
    updatedAt: row.updated_at,
  };
}

export class CustomerServiceError extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "UNAVAILABLE" | "CONFLICT" | "FORBIDDEN",
    message: string
  ) {
    super(message);
    this.name = "CustomerServiceError";
  }
}

export async function listCustomerAddresses(
  userId: string
): Promise<CustomerAddressDTO[]> {
  if (!hasPublicSupabaseEnv()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("addresses")
    .select(
      "id, user_id, recipient_name, phone, line1, line2, city, state, postal_code, country, is_default, created_at, updated_at"
    )
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) {
    throw new CustomerServiceError(
      "UNAVAILABLE",
      "Unable to load saved addresses."
    );
  }

  return (data ?? []).map(mapAddressRow);
}

export async function createCustomerAddress(
  userId: string,
  rawInput: AddressInput
): Promise<CustomerAddressDTO> {
  const input = addressInputSchema.parse(rawInput);
  const supabase = await createSupabaseServerClient();

  const existing = await listCustomerAddresses(userId);
  const shouldBeDefault = input.isDefault || existing.length === 0;

  if (shouldBeDefault && existing.some((addr) => addr.isDefault)) {
    const { error: clearErr } = await supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("user_id", userId)
      .eq("is_default", true);

    if (clearErr) {
      throw new CustomerServiceError(
        "UNAVAILABLE",
        "Unable to update default address preference."
      );
    }
  }

  const { data, error } = await supabase
    .from("addresses")
    .insert({
      user_id: userId,
      recipient_name: input.recipientName,
      phone: input.phone,
      line1: input.line1,
      line2: input.line2,
      city: input.city,
      state: input.state,
      postal_code: input.postalCode,
      country: "IN",
      is_default: shouldBeDefault,
    })
    .select(
      "id, user_id, recipient_name, phone, line1, line2, city, state, postal_code, country, is_default, created_at, updated_at"
    )
    .single();

  if (error || !data) {
    throw new CustomerServiceError("UNAVAILABLE", "Unable to save address.");
  }

  return mapAddressRow(data);
}

export async function updateCustomerAddress(
  userId: string,
  rawAddressId: string,
  rawInput: AddressInput
): Promise<CustomerAddressDTO> {
  const addressId = addressIdSchema.parse(rawAddressId);
  const input = addressInputSchema.parse(rawInput);
  const supabase = await createSupabaseServerClient();

  if (input.isDefault) {
    const { error: clearErr } = await supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("user_id", userId)
      .eq("is_default", true)
      .neq("id", addressId);

    if (clearErr) {
      throw new CustomerServiceError(
        "UNAVAILABLE",
        "Unable to update default address preference."
      );
    }
  }

  const { data, error } = await supabase
    .from("addresses")
    .update({
      recipient_name: input.recipientName,
      phone: input.phone,
      line1: input.line1,
      line2: input.line2,
      city: input.city,
      state: input.state,
      postal_code: input.postalCode,
      is_default: input.isDefault,
    })
    .eq("id", addressId)
    .eq("user_id", userId)
    .select(
      "id, user_id, recipient_name, phone, line1, line2, city, state, postal_code, country, is_default, created_at, updated_at"
    )
    .maybeSingle();

  if (error) {
    throw new CustomerServiceError("UNAVAILABLE", "Unable to update address.");
  }
  if (!data) {
    throw new CustomerServiceError("NOT_FOUND", "Address not found.");
  }

  return mapAddressRow(data);
}

export async function deleteCustomerAddress(
  userId: string,
  rawAddressId: string
): Promise<void> {
  const addressId = addressIdSchema.parse(rawAddressId);
  const supabase = await createSupabaseServerClient();

  const { data: deleted, error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", addressId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new CustomerServiceError("UNAVAILABLE", "Unable to remove address.");
  }
  if (!deleted) {
    throw new CustomerServiceError("NOT_FOUND", "Address not found.");
  }
}

export async function setDefaultCustomerAddress(
  userId: string,
  rawAddressId: string
): Promise<void> {
  const addressId = addressIdSchema.parse(rawAddressId);
  const supabase = await createSupabaseServerClient();

  // Explicit ownership check before calling SECURITY INVOKER RPC
  const { data: owned, error: checkErr } = await supabase
    .from("addresses")
    .select("id")
    .eq("id", addressId)
    .eq("user_id", userId)
    .maybeSingle();

  if (checkErr) {
    throw new CustomerServiceError("UNAVAILABLE", "Unable to verify address.");
  }
  if (!owned) {
    throw new CustomerServiceError("NOT_FOUND", "Address not found.");
  }

  const { error } = await supabase.rpc("set_default_address", {
    p_address_id: addressId,
  });

  if (error) {
    throw new CustomerServiceError(
      "UNAVAILABLE",
      "Unable to set default address."
    );
  }
}

async function ensureCustomerWishlistId(userId: string): Promise<string> {
  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("wishlists")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr) {
    throw new CustomerServiceError("UNAVAILABLE", "Unable to read wishlist.");
  }
  if (existing) {
    return existing.id;
  }

  const { data: created, error: createErr } = await supabase
    .from("wishlists")
    .insert({ user_id: userId })
    .select("id")
    .single();

  if (createErr || !created) {
    throw new CustomerServiceError("UNAVAILABLE", "Unable to initialize wishlist.");
  }

  return created.id;
}

export async function getCustomerWishlistProductIds(
  userId: string
): Promise<string[]> {
  if (!hasPublicSupabaseEnv()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("wishlist_items")
    .select("product_id")
    .eq("user_id", userId);

  if (error) {
    return [];
  }

  return (data ?? []).map((row) => row.product_id);
}

export async function listCustomerWishlist(
  userId: string
): Promise<CustomerWishlistItemDTO[]> {
  if (!hasPublicSupabaseEnv()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data: itemRows, error: itemsError } = await supabase
    .from("wishlist_items")
    .select("id, product_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (itemsError) {
    throw new CustomerServiceError("UNAVAILABLE", "Unable to load wishlist.");
  }

  const savedRows = itemRows ?? [];
  if (savedRows.length === 0) {
    return [];
  }

  const productIds = savedRows.map((row) => row.product_id);

  const [
    { data: prodRows, error: prodErr },
    { data: catRows, error: catErr },
    { data: imgRows, error: imgErr },
    { data: varRows, error: varErr },
  ] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, category_id, slug, sku, title, description, material_disclosure, plating_disclosure, care_instructions, mrp_paise, price_paise, currency, badge_label, occasion, primary_color, weight_grams, dimensions_text"
      )
      .in("id", productIds)
      .eq("status", "active"),
    supabase
      .from("categories")
      .select("id, slug, name, description, image_url, display_order")
      .eq("active", true),
    supabase
      .from("product_images")
      .select(
        "id, product_id, variant_id, cloudinary_public_id, secure_url, alt_text, sort_order, role, width, height"
      )
      .in("product_id", productIds)
      .order("sort_order", { ascending: true }),
    supabase
      .from("product_variants")
      .select(
        "id, product_id, sku, size_label, color_label, price_override_paise, active"
      )
      .in("product_id", productIds)
      .eq("active", true),
  ]);

  if (prodErr || catErr || imgErr || varErr) {
    throw new CustomerServiceError(
      "UNAVAILABLE",
      "Unable to load wishlist product details."
    );
  }

  const variants = (varRows ?? []) as unknown as RawProductVariantRow[];
  const availability = new Map<string, boolean>();
  if (variants.length > 0) {
    const { data: availRows } = await supabase
      .from("published_variant_availability")
      .select("variant_id, in_stock")
      .in(
        "variant_id",
        variants.map((v) => v.id)
      );
    for (const row of availRows ?? []) {
      availability.set(row.variant_id, Boolean(row.in_stock));
    }
  }

  const categoryById = new Map(
    ((catRows ?? []) as unknown as RawCategoryRow[]).map((cat) => [cat.id, cat])
  );
  const productById = new Map(
    ((prodRows ?? []) as unknown as RawProductRow[]).map((prod) => [prod.id, prod])
  );

  const imagesByProduct = new Map<string, RawProductImageRow[]>();
  for (const img of (imgRows ?? []) as unknown as RawProductImageRow[]) {
    const list = imagesByProduct.get(img.product_id) ?? [];
    list.push(img);
    imagesByProduct.set(img.product_id, list);
  }

  const variantsByProduct = new Map<string, RawProductVariantRow[]>();
  for (const variant of variants) {
    const list = variantsByProduct.get(variant.product_id) ?? [];
    list.push(variant);
    variantsByProduct.set(variant.product_id, list);
  }

  const results: CustomerWishlistItemDTO[] = [];
  for (const saved of savedRows) {
    const product = productById.get(saved.product_id);
    if (!product) {
      continue;
    }
    results.push({
      wishlistItemId: saved.id,
      addedAt: saved.created_at,
      product: mapProductToCardDTO({
        product,
        category: product.category_id
          ? categoryById.get(product.category_id) ?? null
          : null,
        images: imagesByProduct.get(product.id) ?? [],
        variants: variantsByProduct.get(product.id) ?? [],
        availabilityByVariantId: availability,
      }),
    });
  }

  return results;
}

export async function addProductToWishlist(
  userId: string,
  rawProductId: string
): Promise<void> {
  const { productId } = wishlistProductSchema.parse({ productId: rawProductId });
  const supabase = await createSupabaseServerClient();

  const { data: product, error: prodErr } = await supabase
    .from("products")
    .select("id")
    .eq("id", productId)
    .eq("status", "active")
    .maybeSingle();

  if (prodErr) {
    throw new CustomerServiceError("UNAVAILABLE", "Unable to verify product.");
  }
  if (!product) {
    throw new CustomerServiceError("NOT_FOUND", "Product not found.");
  }

  const wishlistId = await ensureCustomerWishlistId(userId);
  const { error } = await supabase.from("wishlist_items").upsert(
    {
      wishlist_id: wishlistId,
      user_id: userId,
      product_id: productId,
    },
    { onConflict: "user_id,product_id", ignoreDuplicates: true }
  );

  if (error) {
    throw new CustomerServiceError(
      "UNAVAILABLE",
      "Unable to save item to wishlist."
    );
  }
}

export async function removeProductFromWishlist(
  userId: string,
  rawProductId: string
): Promise<void> {
  const { productId } = wishlistProductSchema.parse({ productId: rawProductId });
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("wishlist_items")
    .delete()
    .eq("user_id", userId)
    .eq("product_id", productId);

  if (error) {
    throw new CustomerServiceError(
      "UNAVAILABLE",
      "Unable to remove item from wishlist."
    );
  }
}

export async function listCustomerOrders(
  userId: string
): Promise<CustomerOrderSummaryDTO[]> {
  if (!hasPublicSupabaseEnv()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data: orderRows, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, created_at, total_paise, currency, status, payment_method, payment_status"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    throw new CustomerServiceError(
      "UNAVAILABLE",
      "Unable to load order history."
    );
  }

  const rows = orderRows ?? [];
  if (rows.length === 0) {
    return [];
  }

  const orderIds = rows.map((r) => r.id);
  const [{ data: itemRows }, { data: shipRows }] = await Promise.all([
    supabase
      .from("order_items")
      .select("order_id, quantity")
      .in("order_id", orderIds),
    supabase
      .from("shipments")
      .select("order_id, status, awb_number, courier_name")
      .in("order_id", orderIds),
  ]);

  const qtyByOrderId = new Map<string, number>();
  for (const item of itemRows ?? []) {
    qtyByOrderId.set(
      item.order_id,
      (qtyByOrderId.get(item.order_id) ?? 0) + item.quantity
    );
  }

  const shipByOrderId = new Map<
    string,
    {
      status: CustomerOrderSummaryDTO["shipmentStatus"];
      awbNumber: string | null;
      courierName: string | null;
    }
  >();
  for (const s of shipRows ?? []) {
    shipByOrderId.set(s.order_id, {
      status: s.status,
      awbNumber: s.awb_number,
      courierName: s.courier_name,
    });
  }

  return rows.map((row) => {
    const ship = shipByOrderId.get(row.id);
    return {
      id: row.id,
      orderNumber: row.order_number,
      createdAt: row.created_at,
      totalPaise: row.total_paise,
      currency: row.currency,
      status: row.status,
      paymentMethod: row.payment_method,
      paymentStatus: row.payment_status,
      itemCount: qtyByOrderId.get(row.id) ?? 0,
      shipmentStatus: ship?.status ?? null,
      awbNumber: ship?.awbNumber ?? null,
      courierName: ship?.courierName ?? null,
    };
  });
}
