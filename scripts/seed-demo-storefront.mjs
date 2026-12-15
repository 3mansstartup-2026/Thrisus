#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error("Missing .env.local in workspace root.");
  }
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function sha256(input) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function assertOk(result, label) {
  if (result.error) {
    throw new Error(`${label}: ${result.error.message}`);
  }
  return result.data;
}

const DEMO_CATEGORIES = [
  {
    slug: "bridal",
    name: "Bridal Heritage",
    description: "Heirloom-inspired bridal kundan chokers and temple haram suites.",
    image_url: "/images/thrisus/cat-bridal.jpg",
    display_order: 1,
    active: true,
  },
  {
    slug: "necklaces",
    name: "Royal Necklaces",
    description: "Temple Lakshmi coin harams, collar chokers, and layered pearl sets.",
    image_url: "/images/thrisus/cat-necklaces.jpg",
    display_order: 2,
    active: true,
  },
  {
    slug: "earrings",
    name: "Jhumkas & Chandbalis",
    description: "Meenakari peacock jhumkas and Victorian American diamond chandbalis.",
    image_url: "/images/thrisus/cat-earrings.jpg",
    display_order: 3,
    active: true,
  },
  {
    slug: "bangles",
    name: "Kundan Bangles",
    description: "Hand-set emerald polki kadas and festive stackable bangles.",
    image_url: "/images/thrisus/cat-bangles.jpg",
    display_order: 4,
    active: true,
  },
  {
    slug: "maang-tikka",
    name: "Maang Tikkas",
    description: "Jadau crescent maang tikkas and bridal matha pattis.",
    image_url: "/images/thrisus/cat-bridal.jpg",
    display_order: 5,
    active: true,
  },
];

const DEMO_PRODUCTS = [
  {
    slug: "noor-imperial-kundan-pearl-bridal-choker-set",
    sku: "TH-DEMO-BRD-001",
    categorySlug: "bridal",
    title: "Noor Imperial Kundan & Pearl Bridal Choker Set",
    description:
      "Hand-crafted imperial kundan choker with clustered freshwater-look pearl drops and matching jhumka earrings.",
    occasion: "bridal",
    badge_label: "bestseller",
    primary_color: "Antique Gold",
    mrp_paise: 499900,
    price_paise: 349900,
    weight_grams: 92.5,
    dimensions_text: "Choker 16 in adjustable dori • Earrings 5.2 cm",
    plating_disclosure: "1.5 Micron 22K Antique Gold Anti-Tarnish Plating",
    material_disclosure: "Hypoallergenic Nickel-Free Brass Alloy with Synthetic Kundan",
    care_instructions: "Store in royal velvet keepsake box; avoid perfume or water.",
    imageUrl: "/images/thrisus/prod-bridal-choker.jpg",
    variants: [
      { sku: "TH-DEMO-BRD-001-AG", color_label: "22K Antique Gold", size_label: "Free Size", stock: 14 },
      { sku: "TH-DEMO-BRD-001-RG", color_label: "Rose Gold", size_label: "Free Size", stock: 4 },
    ],
  },
  {
    slug: "padmavati-temple-lakshmi-coin-haram-set",
    sku: "TH-DEMO-NCK-002",
    categorySlug: "necklaces",
    title: "Padmavati Temple Lakshmi Coin Haram Set",
    description:
      "Traditional South Indian Lakshmi coin haram crafted with matte antique Kemp stone accents.",
    occasion: "festive",
    badge_label: "bestseller",
    primary_color: "Temple Gold",
    mrp_paise: 389900,
    price_paise: 279900,
    weight_grams: 118.0,
    dimensions_text: "Haram 24 in • Matching Jhumka 4.5 cm",
    plating_disclosure: "1.5 Micron 22K Matte Temple Gold Anti-Tarnish Plating",
    material_disclosure: "Hypoallergenic Nickel-Free Brass Alloy with Kemp Stones",
    care_instructions: "Wipe gently with soft dry cotton cloth after wear.",
    imageUrl: "/images/thrisus/prod-haram-set.jpg",
    variants: [
      { sku: "TH-DEMO-NCK-002-TG", color_label: "Matte Temple Gold", size_label: "24 Inch", stock: 18 },
    ],
  },
  {
    slug: "meenakari-peacock-pearl-drop-jhumkas",
    sku: "TH-DEMO-EAR-003",
    categorySlug: "earrings",
    title: "Meenakari Peacock Pearl-Drop Jhumkas",
    description:
      "Featherlight dome jhumkas finished with hand-painted peacock meenakari and pearl ghungroo fringes.",
    occasion: "festive",
    badge_label: "new",
    primary_color: "Emerald Gold",
    mrp_paise: 169900,
    price_paise: 119900,
    weight_grams: 28.4,
    dimensions_text: "Length 5.8 cm • Dome width 2.8 cm",
    plating_disclosure: "1.5 Micron 22K Antique Gold Anti-Tarnish Plating",
    material_disclosure: "Hypoallergenic Nickel-Free Brass Alloy with Meenakari Enamel",
    care_instructions: "Keep in airtight zip pouch inside velvet box.",
    imageUrl: "/images/thrisus/prod-jhumka-pair.jpg",
    variants: [
      { sku: "TH-DEMO-EAR-003-EG", color_label: "Emerald & Gold", size_label: "Standard", stock: 25 },
    ],
  },
  {
    slug: "nizam-emerald-polki-kada-bangle-pair",
    sku: "TH-DEMO-BNG-004",
    categorySlug: "bangles",
    title: "Nizam Emerald & Polki Kada Bangle Pair",
    description:
      "Hinged screw-clasp royal kada pair studded with uncut polki-look stones and deep emerald cabochons.",
    occasion: "bridal",
    badge_label: "limited",
    primary_color: "Emerald",
    mrp_paise: 259900,
    price_paise: 189900,
    weight_grams: 64.0,
    dimensions_text: "Width 1.4 cm • Screw-clasp opening",
    plating_disclosure: "1.5 Micron 22K Antique Gold Anti-Tarnish Plating",
    material_disclosure: "Hypoallergenic Nickel-Free Brass Alloy with Synthetic Polki",
    care_instructions: "Fasten screw clasp securely before storing in padded slot.",
    imageUrl: "/images/thrisus/prod-kundan-bangles.jpg",
    variants: [
      { sku: "TH-DEMO-BNG-004-24", color_label: "22K Gold & Emerald", size_label: "2.4 Inches", stock: 3 },
      { sku: "TH-DEMO-BNG-004-26", color_label: "22K Gold & Emerald", size_label: "2.6 Inches", stock: 0 },
    ],
  },
  {
    slug: "rajwada-jadau-crescent-maang-tikka",
    sku: "TH-DEMO-MTK-005",
    categorySlug: "maang-tikka",
    title: "Rajwada Jadau Crescent Maang Tikka",
    description:
      "Crescent chandbali-silhouette maang tikka accented with pearl strands for sangeet and mehendi.",
    occasion: "festive",
    badge_label: "new",
    primary_color: "Champagne Gold",
    mrp_paise: 149900,
    price_paise: 99900,
    weight_grams: 19.5,
    dimensions_text: "Pendant 4.2 cm • Chain 13 cm",
    plating_disclosure: "1.5 Micron 22K Antique Gold Anti-Tarnish Plating",
    material_disclosure: "Hypoallergenic Nickel-Free Brass Alloy with Faux Pearls",
    care_instructions: "Store flat to protect pearl strand alignment.",
    imageUrl: "/images/thrisus/prod-detail-macro.jpg",
    variants: [
      { sku: "TH-DEMO-MTK-005-CG", color_label: "Champagne Gold", size_label: "Free Size", stock: 12 },
    ],
  },
  {
    slug: "aaradhya-minimalist-9-to-5-pearl-choker",
    sku: "TH-DEMO-NCK-006",
    categorySlug: "necklaces",
    title: "Aaradhya Minimalist 9-to-5 Pearl Choker",
    description:
      "Delicate single-line kundan & pearl collar designed for effortless work-to-evening styling.",
    occasion: "daily",
    badge_label: null,
    primary_color: "Ivory Pearl",
    mrp_paise: 129900,
    price_paise: 89900,
    weight_grams: 22.0,
    dimensions_text: "Length 14.5 in with 3 in extender",
    plating_disclosure: "1.5 Micron 22K Antique Gold Anti-Tarnish Plating",
    material_disclosure: "Hypoallergenic Nickel-Free Brass Alloy with Shell Pearls",
    care_instructions: "Apply skincare and perfume before wearing.",
    imageUrl: "/images/thrisus/prod-detail-macro.jpg",
    variants: [
      { sku: "TH-DEMO-NCK-006-IP", color_label: "Ivory & Gold", size_label: "Free Size", stock: 30 },
    ],
  },
  {
    slug: "zoya-victorian-american-diamond-chandbalis",
    sku: "TH-DEMO-EAR-007",
    categorySlug: "earrings",
    title: "Zoya Victorian American Diamond Chandbalis",
    description:
      "Oxidized Victorian-finish chandbalis with high-luster cubic zirconia drops for cocktail receptions.",
    occasion: "festive",
    badge_label: null,
    primary_color: "Victorian Silver",
    mrp_paise: 229900,
    price_paise: 159900,
    weight_grams: 31.0,
    dimensions_text: "Length 6.0 cm • Push-back stud post",
    plating_disclosure: "Anti-Tarnish Victorian Rhodium-Gold Dual Plating",
    material_disclosure: "Hypoallergenic Nickel-Free Brass Alloy with AAA Cubic Zirconia",
    care_instructions: "Keep dry and wipe with microfiber cloth.",
    imageUrl: "/images/thrisus/prod-jhumka-pair.jpg",
    variants: [
      { sku: "TH-DEMO-EAR-007-VS", color_label: "Victorian Gold", size_label: "Standard", stock: 9 },
    ],
  },
  {
    slug: "maharani-grand-5-piece-bridal-trousseau-suite",
    sku: "TH-DEMO-BRD-008",
    categorySlug: "bridal",
    title: "Maharani Grand 5-Piece Bridal Trousseau Suite",
    description:
      "Complete royal bridal ensemble: Kundan choker, long Rani haram, jhumka pair, maang tikka, and passaa.",
    occasion: "bridal",
    badge_label: "limited",
    primary_color: "Royal Gold",
    mrp_paise: 899900,
    price_paise: 649900,
    weight_grams: 245.0,
    dimensions_text: "Choker 16 in • Rani Haram 28 in • 5-Piece Complete Set",
    plating_disclosure: "1.5 Micron 22K Antique Gold Anti-Tarnish Plating",
    material_disclosure: "Hypoallergenic Nickel-Free Brass Alloy with Synthetic Kundan",
    care_instructions: "Ships in complimentary Velvet Keepsake Chest.",
    imageUrl: "/images/thrisus/prod-bridal-choker.jpg",
    variants: [
      { sku: "TH-DEMO-BRD-008-RG", color_label: "22K Royal Gold", size_label: "Complete Set", stock: 5 },
    ],
  },
];

const DEMO_COUPONS = [
  {
    code: "UPI5",
    title: "Prepaid UPI 5% Booster",
    discount_type: "percent",
    discount_value: 5,
    max_discount_paise: 50000,
    min_order_paise: 99900,
    payment_scope: "PREPAID_ONLY",
    first_order_only: false,
    usage_limit: 500,
    is_active: true,
  },
  {
    code: "ROYAL500",
    title: "Bridal Flat ₹500 Off",
    discount_type: "flat_paise",
    discount_value: 50000,
    max_discount_paise: 50000,
    min_order_paise: 349900,
    payment_scope: "ALL",
    first_order_only: false,
    usage_limit: 300,
    is_active: true,
  },
  {
    code: "FIRST10",
    title: "First Order Royal Welcome",
    discount_type: "percent",
    discount_value: 10,
    max_discount_paise: 40000,
    min_order_paise: 0,
    payment_scope: "ALL",
    first_order_only: true,
    usage_limit: 1000,
    is_active: true,
  },
];

async function runClean(supabase) {
  console.log("Cleaning [DEMO] / TH-DEMO-* records...");

  const { data: demoTickets } = await supabase
    .from("support_tickets")
    .select("id")
    .like("ticket_number", "TH-DEMO-%");
  if (demoTickets?.length) {
    const ticketIds = demoTickets.map((t) => t.id);
    await supabase.from("support_messages").delete().in("ticket_id", ticketIds);
    await supabase.from("support_tickets").delete().in("id", ticketIds);
  }

  await supabase.from("reviews").delete().like("order_reference", "TH-DEMO-%");

  const { data: demoOrders } = await supabase
    .from("orders")
    .select("id, quote_id")
    .like("order_number", "TH-DEMO-%");
  if (demoOrders?.length) {
    const orderIds = demoOrders.map((o) => o.id);
    const quoteIds = demoOrders.map((o) => o.quote_id).filter(Boolean);
    await supabase.from("shipment_events").delete().in("order_id", orderIds);
    await supabase.from("shipments").delete().in("order_id", orderIds);
    await supabase.from("payments").delete().in("order_id", orderIds);
    await supabase.from("order_status_history").delete().in("order_id", orderIds);
    await supabase.from("order_items").delete().in("order_id", orderIds);
    await supabase.from("orders").delete().in("id", orderIds);
    if (quoteIds.length) {
      await supabase.from("checkout_quotes").delete().in("id", quoteIds);
    }
  }

  await supabase
    .from("carts")
    .delete()
    .eq("guest_token_hash", sha256("thrisus-demo-cart-seed"));

  await supabase
    .from("coupons")
    .delete()
    .in("code", DEMO_COUPONS.map((c) => c.code));

  const { data: demoProducts } = await supabase
    .from("products")
    .select("id")
    .like("sku", "TH-DEMO-%");
  if (demoProducts?.length) {
    const prodIds = demoProducts.map((p) => p.id);
    const { data: variants } = await supabase
      .from("product_variants")
      .select("id")
      .in("product_id", prodIds);
    if (variants?.length) {
      const varIds = variants.map((v) => v.id);
      await supabase.from("product_inventory").delete().in("variant_id", varIds);
      await supabase.from("product_variants").delete().in("id", varIds);
    }
    await supabase.from("product_images").delete().in("product_id", prodIds);
    await supabase.from("products").delete().in("id", prodIds);
  }

  console.log("Demo cleanup complete.");
}

async function resolveDemoUserId(supabase) {
  const { data } = await supabase.auth.admin.listUsers({ page: 1, perPage: 100 });
  const target = data?.users?.find(
    (u) => u.email?.toLowerCase() === "vasankeerthi089@gmail.com"
  );
  return target?.id ?? null;
}

async function runSeed(supabase) {
  const summary = {
    categories: 0,
    products: 0,
    variants: 0,
    coupons: 0,
    orders: 0,
    reviews: 0,
    tickets: 0,
  };

  // 1. Categories
  const categoryBySlug = new Map();
  for (const cat of DEMO_CATEGORIES) {
    const rows = assertOk(
      await supabase
        .from("categories")
        .upsert(cat, { onConflict: "slug" })
        .select("id, slug"),
      `upsert category ${cat.slug}`
    );
    categoryBySlug.set(cat.slug, rows[0].id);
    summary.categories += 1;
  }

  // 2. Products, Variants, Inventory & Images
  const seededVariantsBySku = new Map();
  const seededProductsBySlug = new Map();

  for (const p of DEMO_PRODUCTS) {
    const categoryId = categoryBySlug.get(p.categorySlug) ?? null;
    const prodRows = assertOk(
      await supabase
        .from("products")
        .upsert(
          {
            slug: p.slug,
            sku: p.sku,
            category_id: categoryId,
            title: p.title,
            description: p.description,
            occasion: p.occasion,
            badge_label: p.badge_label,
            primary_color: p.primary_color,
            mrp_paise: p.mrp_paise,
            price_paise: p.price_paise,
            currency: "INR",
            weight_grams: p.weight_grams,
            dimensions_text: p.dimensions_text,
            plating_disclosure: p.plating_disclosure,
            material_disclosure: p.material_disclosure,
            care_instructions: p.care_instructions,
            claims_approved: true,
            status: "active",
          },
          { onConflict: "slug" }
        )
        .select("id, slug, title, mrp_paise, price_paise"),
      `upsert product ${p.slug}`
    );
    const productRow = prodRows[0];
    seededProductsBySlug.set(p.slug, productRow);
    summary.products += 1;

    // Hero image (idempotent replace for demo)
    await supabase
      .from("product_images")
      .delete()
      .eq("product_id", productRow.id)
      .eq("role", "hero");
    assertOk(
      await supabase.from("product_images").insert({
        product_id: productRow.id,
        cloudinary_public_id: `thrisus/demo/${p.slug}-hero`,
        secure_url: p.imageUrl,
        alt_text: `${p.title} 4:5 studio view`,
        sort_order: 0,
        role: "hero",
        width: 800,
        height: 1000,
      }),
      `insert hero image for ${p.slug}`
    );

    for (const v of p.variants) {
      const varRows = assertOk(
        await supabase
          .from("product_variants")
          .upsert(
            {
              product_id: productRow.id,
              sku: v.sku,
              color_label: v.color_label,
              size_label: v.size_label,
              price_override_paise: p.price_paise,
              active: true,
            },
            { onConflict: "sku" }
          )
          .select("id, sku, color_label, size_label"),
        `upsert variant ${v.sku}`
      );
      const variantRow = varRows[0];
      seededVariantsBySku.set(v.sku, { ...variantRow, product: productRow });
      summary.variants += 1;

      assertOk(
        await supabase.from("product_inventory").upsert(
          {
            variant_id: variantRow.id,
            stock_quantity: v.stock,
            reserved_quantity: 0,
            supplier_notes: "[DEMO] Initial showroom stock",
          },
          { onConflict: "variant_id" }
        ),
        `upsert inventory ${v.sku}`
      );
    }
  }

  // 3. Promo Coupons
  for (const coupon of DEMO_COUPONS) {
    assertOk(
      await supabase.from("coupons").upsert(coupon, { onConflict: "code" }),
      `upsert coupon ${coupon.code}`
    );
    summary.coupons += 1;
  }

  // 4. Demo Orders, Payments, and Shipments
  const demoUserId = await resolveDemoUserId(supabase);
  const demoGuestHash = sha256("thrisus-demo-cart-seed");

  // Ensure a converted demo cart exists to satisfy checkout_quotes.cart_id FK
  const { data: existingCart } = await supabase
    .from("carts")
    .select("id")
    .eq("guest_token_hash", demoGuestHash)
    .maybeSingle();

  let demoCartId = existingCart?.id;
  if (!demoCartId) {
    const cartRows = assertOk(
      await supabase
        .from("carts")
        .insert({
          guest_token_hash: demoGuestHash,
          status: "converted",
        })
        .select("id"),
      "create demo converted cart"
    );
    demoCartId = cartRows[0].id;
  }

  const demoOrdersSpec = [
    {
      order_number: "TH-DEMO-1001",
      variantSku: "TH-DEMO-BRD-001-AG",
      quantity: 1,
      payment_method: "prepaid",
      payment_status: "captured",
      order_status: "confirmed",
      total_paise: 349900,
      shipment: null,
      address: {
        recipient_name: "Keerthi Vasan [DEMO]",
        phone: "+919876543210",
        line1: "42 Cathedral Road, Gopalapuram",
        city: "Chennai",
        state: "Tamil Nadu",
        postal_code: "600086",
        country: "IN",
      },
    },
    {
      order_number: "TH-DEMO-1002",
      variantSku: "TH-DEMO-BRD-001-AG",
      quantity: 1,
      payment_method: "cod",
      payment_status: "unpaid",
      order_status: "confirmed",
      total_paise: 429900,
      cod_fee_paise: 80000,
      shipment: null,
      address: {
        recipient_name: "Divya Nair [DEMO]",
        phone: "+919840011223",
        line1: "18 Indiranagar 100ft Road",
        city: "Bengaluru",
        state: "Karnataka",
        postal_code: "560038",
        country: "IN",
      },
    },
    {
      order_number: "TH-DEMO-1003",
      variantSku: "TH-DEMO-NCK-002-TG",
      quantity: 1,
      payment_method: "prepaid",
      payment_status: "captured",
      order_status: "shipped",
      total_paise: 279900,
      shipment: {
        status: "in_transit",
        awb_number: "SR98234120IN",
        courier_name: "Shiprocket Express",
        tracking_url: "https://shiprocket.co/tracking/SR98234120IN",
        provider_status_label: "IN TRANSIT",
      },
      address: {
        recipient_name: "Meera Krishnan [DEMO]",
        phone: "+919444099887",
        line1: "9 Race Course Road",
        city: "Coimbatore",
        state: "Tamil Nadu",
        postal_code: "641018",
        country: "IN",
      },
    },
    {
      order_number: "TH-DEMO-1004",
      variantSku: "TH-DEMO-EAR-003-EG",
      quantity: 2,
      payment_method: "prepaid",
      payment_status: "captured",
      order_status: "delivered",
      total_paise: 239800,
      shipment: {
        status: "delivered",
        awb_number: "SR98234121IN",
        courier_name: "Delhivery Surface",
        tracking_url: "https://shiprocket.co/tracking/SR98234121IN",
        provider_status_label: "DELIVERED",
      },
      address: {
        recipient_name: "Keerthi Vasan [DEMO]",
        phone: "+919876543210",
        line1: "42 Cathedral Road, Gopalapuram",
        city: "Chennai",
        state: "Tamil Nadu",
        postal_code: "600086",
        country: "IN",
      },
    },
  ];

  let firstOrderId = null;
  for (const spec of demoOrdersSpec) {
    const vInfo = seededVariantsBySku.get(spec.variantSku);
    const { data: existingOrder } = await supabase
      .from("orders")
      .select("id")
      .eq("order_number", spec.order_number)
      .maybeSingle();

    let orderId = existingOrder?.id ?? null;
    if (!orderId) {
      const subtotalPaise = vInfo.product.price_paise * spec.quantity;
      const codFeePaise = spec.cod_fee_paise ?? 0;
      const quoteHash = sha256(`demo-quote-${spec.order_number}`);
      const quoteRows = assertOk(
        await supabase
          .from("checkout_quotes")
          .insert({
            cart_id: demoCartId,
            user_id: demoUserId,
            guest_token_hash: demoUserId ? null : demoGuestHash,
            payment_method: spec.payment_method,
            postal_code: spec.address.postal_code,
            address_snapshot: spec.address,
            line_items: [
              {
                product_id: vInfo.product.id,
                variant_id: vInfo.id,
                sku: vInfo.sku,
                quantity: spec.quantity,
                unit_price_paise: vInfo.product.price_paise,
                line_total_paise: subtotalPaise,
              },
            ],
            currency: "INR",
            subtotal_paise: subtotalPaise,
            discount_paise: 0,
            shipping_paise: 0,
            cod_fee_paise: codFeePaise,
            tax_paise: 0,
            total_paise: spec.total_paise,
            quote_hash: quoteHash,
            expires_at: new Date(Date.now() + 86400000).toISOString(),
            status: "consumed",
          })
          .select("id"),
        `insert quote for ${spec.order_number}`
      );

      const orderRows = assertOk(
        await supabase
          .from("orders")
          .insert({
            order_number: spec.order_number,
            quote_id: quoteRows[0].id,
            user_id: demoUserId,
            guest_token_hash: demoUserId ? null : demoGuestHash,
            idempotency_key: `demo-seed-${spec.order_number}`,
            status: spec.order_status,
            payment_method: spec.payment_method,
            payment_status: spec.payment_status,
            currency: "INR",
            subtotal_paise: subtotalPaise,
            discount_paise: 0,
            shipping_paise: 0,
            cod_fee_paise: codFeePaise,
            tax_paise: 0,
            total_paise: spec.total_paise,
            postal_code: spec.address.postal_code,
            address_snapshot: spec.address,
            quote_hash: quoteHash,
          })
          .select("id"),
        `insert order ${spec.order_number}`
      );
      orderId = orderRows[0].id;

      assertOk(
        await supabase.from("order_items").insert({
          order_id: orderId,
          product_id: vInfo.product.id,
          variant_id: vInfo.id,
          sku: vInfo.sku,
          product_slug: vInfo.product.slug,
          product_title: vInfo.product.title,
          color_label: vInfo.color_label,
          size_label: vInfo.size_label,
          unit_price_paise: vInfo.product.price_paise,
          mrp_paise: vInfo.product.mrp_paise,
          quantity: spec.quantity,
          line_total_paise: subtotalPaise,
        }),
        `insert order_item for ${spec.order_number}`
      );

      assertOk(
        await supabase.from("payments").insert({
          order_id: orderId,
          provider: spec.payment_method === "cod" ? "cod" : "razorpay",
          provider_order_id:
            spec.payment_method === "prepaid"
              ? `order_demo_${spec.order_number}`
              : null,
          provider_payment_id:
            spec.payment_status === "captured"
              ? `pay_demo_${spec.order_number}`
              : null,
          amount_paise: spec.total_paise,
          currency: "INR",
          status: spec.payment_status,
          signature_verified: spec.payment_status === "captured",
        }),
        `insert payment for ${spec.order_number}`
      );

      if (spec.shipment) {
        assertOk(
          await supabase.from("shipments").insert({
            order_id: orderId,
            idempotency_key: `demo-ship-${spec.order_number}`,
            provider: "shiprocket",
            awb_number: spec.shipment.awb_number,
            courier_name: spec.shipment.courier_name,
            tracking_url: spec.shipment.tracking_url,
            status: spec.shipment.status,
            provider_status_label: spec.shipment.provider_status_label,
            package_weight_grams: 250,
            package_length_cm: 18,
            package_breadth_cm: 14,
            package_height_cm: 6,
          }),
          `insert shipment for ${spec.order_number}`
        );
      }
    }
    if (!firstOrderId) firstOrderId = orderId;
    summary.orders += 1;
  }

  // 5. Verified Buyer Reviews
  await supabase.from("reviews").delete().like("order_reference", "TH-DEMO-%");
  const demoReviews = [
    {
      productSlug: "noor-imperial-kundan-pearl-bridal-choker-set",
      author_display_name: "Ananya S. [DEMO]",
      rating: 5,
      title: "Looks indistinguishable from real jadau gold",
      body: "Wore this for my muhurtham and received endless compliments. Lightweight and zero skin irritation.",
      verified_purchase: true,
      order_reference: "TH-DEMO-1001",
      moderation_state: "approved",
      is_featured: true,
    },
    {
      productSlug: "padmavati-temple-lakshmi-coin-haram-set",
      author_display_name: "Meera K. [DEMO]",
      rating: 5,
      title: "Rich matte temple finish",
      body: "Paired beautifully with my Kanjeevaram silk saree. Arrived in a plush velvet keepsake chest.",
      verified_purchase: true,
      order_reference: "TH-DEMO-1003",
      moderation_state: "approved",
      is_featured: true,
    },
    {
      productSlug: "meenakari-peacock-pearl-drop-jhumkas",
      author_display_name: "Lakshmi R. [DEMO]",
      rating: 4,
      title: "Vibrant meenakari detailing",
      body: "Super comfortable weight for a 6-hour sangeet celebration.",
      verified_purchase: true,
      order_reference: "TH-DEMO-1004",
      moderation_state: "pending",
      is_featured: false,
    },
    {
      productSlug: "nizam-emerald-polki-kada-bangle-pair",
      author_display_name: "Priya M. [DEMO]",
      rating: 5,
      title: "Easy screw-clasp fit",
      body: "Deep emerald stones catch warm wedding lights effortlessly.",
      verified_purchase: true,
      order_reference: "TH-DEMO-1002",
      moderation_state: "pending",
      is_featured: false,
    },
  ];

  for (const rev of demoReviews) {
    const prod = seededProductsBySlug.get(rev.productSlug);
    assertOk(
      await supabase.from("reviews").insert({
        product_id: prod.id,
        user_id: demoUserId,
        author_display_name: rev.author_display_name,
        rating: rev.rating,
        title: rev.title,
        body: rev.body,
        verified_purchase: rev.verified_purchase,
        order_reference: rev.order_reference,
        moderation_state: rev.moderation_state,
        is_featured: rev.is_featured,
      }),
      `insert review ${rev.order_reference}`
    );
    summary.reviews += 1;
  }

  // 6. Support Tickets & Messages
  const demoTickets = [
    {
      ticket_number: "TH-DEMO-TKT-101",
      topic: "bridal-stylist",
      customer_name: "Divya Nair [DEMO]",
      customer_contact: "+919840011223",
      status: "open",
      priority: "high",
      order_id: firstOrderId,
      initialMessage:
        "[DEMO] Looking for matching Kundan bangles and maang tikka to pair with Noor Imperial Choker for a December wedding.",
    },
    {
      ticket_number: "TH-DEMO-TKT-102",
      topic: "order-support",
      customer_name: "Meera Krishnan [DEMO]",
      customer_contact: "+919444099887",
      status: "in_progress",
      priority: "normal",
      order_id: firstOrderId,
      initialMessage:
        "[DEMO] Please confirm velvet chest gift wrapping is included for order #TH-DEMO-1003.",
    },
  ];

  for (const tkt of demoTickets) {
    const tktRows = assertOk(
      await supabase
        .from("support_tickets")
        .upsert(
          {
            ticket_number: tkt.ticket_number,
            topic: tkt.topic,
            customer_name: tkt.customer_name,
            customer_contact: tkt.customer_contact,
            status: tkt.status,
            priority: tkt.priority,
            order_id: tkt.order_id,
            user_id: demoUserId,
          },
          { onConflict: "ticket_number" }
        )
        .select("id"),
      `upsert ticket ${tkt.ticket_number}`
    );
    const ticketId = tktRows[0].id;
    const { data: existingMsgs } = await supabase
      .from("support_messages")
      .select("id")
      .eq("ticket_id", ticketId)
      .limit(1);
    if (!existingMsgs?.length) {
      assertOk(
        await supabase.from("support_messages").insert({
          ticket_id: ticketId,
          sender_role: "customer",
          sender_id: demoUserId,
          body: tkt.initialMessage,
          is_internal_note: false,
        }),
        `insert message for ${tkt.ticket_number}`
      );
    }
    summary.tickets += 1;
  }

  console.log("Demo seed completed successfully:");
  console.log(JSON.stringify(summary, null, 2));
}

async function main() {
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local."
    );
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (process.argv.includes("--clean")) {
    await runClean(supabase);
  } else {
    await runSeed(supabase);
  }
}

main().catch((err) => {
  console.error(`Seed error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
