export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type OrderStatus =
  | "draft"
  | "pending_payment"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "payment_failed"
  | "return_requested"
  | "returned"
  | "refunded";
export type PaymentStatus = "unpaid" | "authorized" | "captured" | "failed";
export type OrderPaymentMethod = "prepaid" | "cod";
export type RefundStatus = "pending" | "processed" | "failed";
export type WebhookProcessingStatus =
  | "received"
  | "processed"
  | "ignored_duplicate"
  | "ignored_out_of_order"
  | "reconciliation_required"
  | "failed";

export type StaffRole = "owner" | "catalog_manager" | "fulfillment" | "support";
export type CatalogStatus = "draft" | "active" | "archived";
export type ImageRole = "hero" | "detail" | "lifestyle";
export type ProductOccasion = "bridal" | "festive" | "daily";
export type ProductBadge = "new" | "bestseller" | "limited";

/**
 * Generated-format Supabase Database contract matching
 * supabase/migrations/20261208000001_t02_foundation_auth_rbac_catalog.sql.
 * Refresh against a running local Supabase instance via: npm run db:types
 */
export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string;
          country: string;
          created_at: string;
          id: string;
          is_default: boolean;
          line1: string;
          line2: string | null;
          phone: string;
          postal_code: string;
          recipient_name: string;
          state: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          city: string;
          country?: string;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          line1: string;
          line2?: string | null;
          phone: string;
          postal_code: string;
          recipient_name: string;
          state: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          city?: string;
          country?: string;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          line1?: string;
          line2?: string | null;
          phone?: string;
          postal_code?: string;
          recipient_name?: string;
          state?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          action: string;
          actor_role: StaffRole | null;
          actor_user_id: string | null;
          created_at: string;
          id: string;
          request_id: string;
          summary: Json;
          target_id: string | null;
          target_type: string;
        };
        Insert: {
          action: string;
          actor_role?: StaffRole | null;
          actor_user_id?: string | null;
          created_at?: string;
          id?: string;
          request_id?: string;
          summary?: Json;
          target_id?: string | null;
          target_type: string;
        };
        Update: {
          action?: string;
          actor_role?: StaffRole | null;
          actor_user_id?: string | null;
          created_at?: string;
          id?: string;
          request_id?: string;
          summary?: Json;
          target_id?: string | null;
          target_type?: string;
        };
        Relationships: [];
      };
      cart_items: {
        Row: {
          cart_id: string;
          created_at: string;
          id: string;
          quantity: number;
          updated_at: string;
          variant_id: string;
        };
        Insert: {
          cart_id: string;
          created_at?: string;
          id?: string;
          quantity: number;
          updated_at?: string;
          variant_id: string;
        };
        Update: {
          cart_id?: string;
          created_at?: string;
          id?: string;
          quantity?: number;
          updated_at?: string;
          variant_id?: string;
        };
        Relationships: [];
      };
      cart_mutation_idempotency: {
        Row: {
          cart_id: string;
          created_at: string;
          idempotency_key: string;
        };
        Insert: {
          cart_id: string;
          created_at?: string;
          idempotency_key: string;
        };
        Update: {
          cart_id?: string;
          created_at?: string;
          idempotency_key?: string;
        };
        Relationships: [];
      };
      carts: {
        Row: {
          created_at: string;
          guest_token_hash: string | null;
          id: string;
          status: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          guest_token_hash?: string | null;
          id?: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          guest_token_hash?: string | null;
          id?: string;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          active: boolean;
          created_at: string;
          description: string | null;
          display_order: number;
          id: string;
          image_public_id: string | null;
          image_url: string | null;
          name: string;
          slug: string;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          description?: string | null;
          display_order?: number;
          id?: string;
          image_public_id?: string | null;
          image_url?: string | null;
          name: string;
          slug: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          description?: string | null;
          display_order?: number;
          id?: string;
          image_public_id?: string | null;
          image_url?: string | null;
          name?: string;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      checkout_quotes: {
        Row: {
          address_snapshot: Json;
          cart_id: string;
          cod_eligible: boolean;
          cod_fee_paise: number;
          cod_ineligible_reason: string | null;
          created_at: string;
          currency: string;
          discount_paise: number;
          expires_at: string;
          guest_token_hash: string | null;
          id: string;
          line_items: Json;
          payment_method: string;
          postal_code: string;
          promo_code: string | null;
          quote_hash: string;
          shipping_paise: number;
          status: string;
          subtotal_paise: number;
          tax_paise: number;
          total_paise: number;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          address_snapshot: Json;
          cart_id: string;
          cod_eligible?: boolean;
          cod_fee_paise?: number;
          cod_ineligible_reason?: string | null;
          created_at?: string;
          currency?: string;
          discount_paise?: number;
          expires_at: string;
          guest_token_hash?: string | null;
          id?: string;
          line_items: Json;
          payment_method: string;
          postal_code: string;
          promo_code?: string | null;
          quote_hash: string;
          shipping_paise?: number;
          status?: string;
          subtotal_paise: number;
          tax_paise?: number;
          total_paise: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          address_snapshot?: Json;
          cart_id?: string;
          cod_eligible?: boolean;
          cod_fee_paise?: number;
          cod_ineligible_reason?: string | null;
          created_at?: string;
          currency?: string;
          discount_paise?: number;
          expires_at?: string;
          guest_token_hash?: string | null;
          id?: string;
          line_items?: Json;
          payment_method?: string;
          postal_code?: string;
          promo_code?: string | null;
          quote_hash?: string;
          shipping_paise?: number;
          status?: string;
          subtotal_paise?: number;
          tax_paise?: number;
          total_paise?: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      checkout_reservation_idempotency: {
        Row: {
          created_at: string;
          expires_at: string;
          idempotency_key: string;
          item_count: number;
          quote_id: string;
        };
        Insert: {
          created_at?: string;
          expires_at: string;
          idempotency_key: string;
          item_count: number;
          quote_id: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          idempotency_key?: string;
          item_count?: number;
          quote_id?: string;
        };
        Relationships: [];
      };
      inventory_movements: {
        Row: {
          actor_user_id: string | null;
          balance_after: number;
          created_at: string;
          delta_quantity: number;
          id: string;
          idempotency_key: string;
          order_ref: string | null;
          reason: string;
          variant_id: string;
        };
        Insert: {
          actor_user_id?: string | null;
          balance_after: number;
          created_at?: string;
          delta_quantity: number;
          id?: string;
          idempotency_key: string;
          order_ref?: string | null;
          reason: string;
          variant_id: string;
        };
        Update: {
          actor_user_id?: string | null;
          balance_after?: number;
          created_at?: string;
          delta_quantity?: number;
          id?: string;
          idempotency_key?: string;
          order_ref?: string | null;
          reason?: string;
          variant_id?: string;
        };
        Relationships: [];
      };
      inventory_reservations: {
        Row: {
          created_at: string;
          expires_at: string;
          id: string;
          idempotency_key: string;
          quantity: number;
          quote_id: string;
          released_at: string | null;
          status: string;
          variant_id: string;
        };
        Insert: {
          created_at?: string;
          expires_at: string;
          id?: string;
          idempotency_key: string;
          quantity: number;
          quote_id: string;
          released_at?: string | null;
          status?: string;
          variant_id: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          id?: string;
          idempotency_key?: string;
          quantity?: number;
          quote_id?: string;
          released_at?: string | null;
          status?: string;
          variant_id?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          color_label: string | null;
          created_at: string;
          id: string;
          line_total_paise: number;
          mrp_paise: number;
          order_id: string;
          product_id: string;
          product_slug: string;
          product_title: string;
          quantity: number;
          size_label: string | null;
          sku: string;
          unit_price_paise: number;
          variant_id: string;
        };
        Insert: {
          color_label?: string | null;
          created_at?: string;
          id?: string;
          line_total_paise: number;
          mrp_paise: number;
          order_id: string;
          product_id: string;
          product_slug: string;
          product_title: string;
          quantity: number;
          size_label?: string | null;
          sku: string;
          unit_price_paise: number;
          variant_id: string;
        };
        Update: {
          color_label?: string | null;
          created_at?: string;
          id?: string;
          line_total_paise?: number;
          mrp_paise?: number;
          order_id?: string;
          product_id?: string;
          product_slug?: string;
          product_title?: string;
          quantity?: number;
          size_label?: string | null;
          sku?: string;
          unit_price_paise?: number;
          variant_id?: string;
        };
        Relationships: [];
      };
      order_status_history: {
        Row: {
          actor_user_id: string | null;
          created_at: string;
          from_status: OrderStatus | null;
          id: string;
          note: string | null;
          order_id: string;
          reason_code: string | null;
          source: string;
          to_status: OrderStatus;
        };
        Insert: {
          actor_user_id?: string | null;
          created_at?: string;
          from_status?: OrderStatus | null;
          id?: string;
          note?: string | null;
          order_id: string;
          reason_code?: string | null;
          source: string;
          to_status: OrderStatus;
        };
        Update: {
          actor_user_id?: string | null;
          created_at?: string;
          from_status?: OrderStatus | null;
          id?: string;
          note?: string | null;
          order_id?: string;
          reason_code?: string | null;
          source?: string;
          to_status?: OrderStatus;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          address_snapshot: Json;
          cancelled_at: string | null;
          cart_id: string | null;
          cod_fee_paise: number;
          cod_verified_at: string | null;
          confirmed_at: string | null;
          created_at: string;
          currency: string;
          discount_paise: number;
          guest_token_hash: string | null;
          id: string;
          idempotency_key: string;
          needs_reconciliation: boolean;
          order_number: string;
          payment_method: OrderPaymentMethod;
          payment_status: PaymentStatus;
          postal_code: string;
          promo_code: string | null;
          quote_hash: string;
          quote_id: string;
          reconciliation_reason: string | null;
          shipping_paise: number;
          status: OrderStatus;
          subtotal_paise: number;
          tax_paise: number;
          total_paise: number;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          address_snapshot: Json;
          cancelled_at?: string | null;
          cart_id?: string | null;
          cod_fee_paise?: number;
          cod_verified_at?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
          currency?: string;
          discount_paise?: number;
          guest_token_hash?: string | null;
          id?: string;
          idempotency_key: string;
          needs_reconciliation?: boolean;
          order_number: string;
          payment_method: OrderPaymentMethod;
          payment_status?: PaymentStatus;
          postal_code: string;
          promo_code?: string | null;
          quote_hash: string;
          quote_id: string;
          reconciliation_reason?: string | null;
          shipping_paise?: number;
          status?: OrderStatus;
          subtotal_paise: number;
          tax_paise?: number;
          total_paise: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          address_snapshot?: Json;
          cancelled_at?: string | null;
          cart_id?: string | null;
          cod_fee_paise?: number;
          cod_verified_at?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
          currency?: string;
          discount_paise?: number;
          guest_token_hash?: string | null;
          id?: string;
          idempotency_key?: string;
          needs_reconciliation?: boolean;
          order_number?: string;
          payment_method?: OrderPaymentMethod;
          payment_status?: PaymentStatus;
          postal_code?: string;
          promo_code?: string | null;
          quote_hash?: string;
          quote_id?: string;
          reconciliation_reason?: string | null;
          shipping_paise?: number;
          status?: OrderStatus;
          subtotal_paise?: number;
          tax_paise?: number;
          total_paise?: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          amount_paise: number;
          attempt_number: number;
          authorized_at: string | null;
          captured_at: string | null;
          created_at: string;
          currency: string;
          failed_at: string | null;
          id: string;
          order_id: string;
          payment_method_type: string | null;
          provider: string;
          provider_order_id: string | null;
          provider_payment_id: string | null;
          safe_error_code: string | null;
          safe_error_message: string | null;
          signature_verified: boolean;
          status: PaymentStatus;
          updated_at: string;
        };
        Insert: {
          amount_paise: number;
          attempt_number?: number;
          authorized_at?: string | null;
          captured_at?: string | null;
          created_at?: string;
          currency?: string;
          failed_at?: string | null;
          id?: string;
          order_id: string;
          payment_method_type?: string | null;
          provider: string;
          provider_order_id?: string | null;
          provider_payment_id?: string | null;
          safe_error_code?: string | null;
          safe_error_message?: string | null;
          signature_verified?: boolean;
          status?: PaymentStatus;
          updated_at?: string;
        };
        Update: {
          amount_paise?: number;
          attempt_number?: number;
          authorized_at?: string | null;
          captured_at?: string | null;
          created_at?: string;
          currency?: string;
          failed_at?: string | null;
          id?: string;
          order_id?: string;
          payment_method_type?: string | null;
          provider?: string;
          provider_order_id?: string | null;
          provider_payment_id?: string | null;
          safe_error_code?: string | null;
          safe_error_message?: string | null;
          signature_verified?: boolean;
          status?: PaymentStatus;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_images: {
        Row: {
          alt_text: string;
          cloudinary_public_id: string;
          created_at: string;
          height: number | null;
          id: string;
          product_id: string;
          role: ImageRole;
          secure_url: string;
          sort_order: number;
          variant_id: string | null;
          width: number | null;
        };
        Insert: {
          alt_text: string;
          cloudinary_public_id: string;
          created_at?: string;
          height?: number | null;
          id?: string;
          product_id: string;
          role?: ImageRole;
          secure_url: string;
          sort_order?: number;
          variant_id?: string | null;
          width?: number | null;
        };
        Update: {
          alt_text?: string;
          cloudinary_public_id?: string;
          created_at?: string;
          height?: number | null;
          id?: string;
          product_id?: string;
          role?: ImageRole;
          secure_url?: string;
          sort_order?: number;
          variant_id?: string | null;
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_images_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
        ];
      };
      product_inventory: {
        Row: {
          reserved_quantity: number;
          stock_quantity: number;
          supplier_notes: string | null;
          updated_at: string;
          variant_id: string;
        };
        Insert: {
          reserved_quantity?: number;
          stock_quantity?: number;
          supplier_notes?: string | null;
          updated_at?: string;
          variant_id: string;
        };
        Update: {
          reserved_quantity?: number;
          stock_quantity?: number;
          supplier_notes?: string | null;
          updated_at?: string;
          variant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_inventory_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: true;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
        ];
      };
      product_variants: {
        Row: {
          active: boolean;
          color_label: string | null;
          created_at: string;
          id: string;
          price_override_paise: number | null;
          product_id: string;
          size_label: string | null;
          sku: string;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          color_label?: string | null;
          created_at?: string;
          id?: string;
          price_override_paise?: number | null;
          product_id: string;
          size_label?: string | null;
          sku: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          color_label?: string | null;
          created_at?: string;
          id?: string;
          price_override_paise?: number | null;
          product_id?: string;
          size_label?: string | null;
          sku?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          badge_label: ProductBadge | null;
          care_instructions: string | null;
          category_id: string | null;
          claims_approved: boolean;
          created_at: string;
          currency: string;
          description: string | null;
          dimensions_text: string | null;
          featured_rank: number | null;
          id: string;
          material_disclosure: string | null;
          mrp_paise: number;
          occasion: ProductOccasion | null;
          plating_disclosure: string | null;
          price_paise: number;
          primary_color: string | null;
          seo_description: string | null;
          seo_title: string | null;
          sku: string;
          slug: string;
          status: CatalogStatus;
          title: string;
          updated_at: string;
          weight_grams: number | null;
        };
        Insert: {
          badge_label?: ProductBadge | null;
          care_instructions?: string | null;
          category_id?: string | null;
          claims_approved?: boolean;
          created_at?: string;
          currency?: string;
          description?: string | null;
          dimensions_text?: string | null;
          featured_rank?: number | null;
          id?: string;
          material_disclosure?: string | null;
          mrp_paise: number;
          occasion?: ProductOccasion | null;
          plating_disclosure?: string | null;
          price_paise: number;
          primary_color?: string | null;
          seo_description?: string | null;
          seo_title?: string | null;
          sku: string;
          slug: string;
          status?: CatalogStatus;
          title: string;
          updated_at?: string;
          weight_grams?: number | null;
        };
        Update: {
          badge_label?: ProductBadge | null;
          care_instructions?: string | null;
          category_id?: string | null;
          claims_approved?: boolean;
          created_at?: string;
          currency?: string;
          description?: string | null;
          dimensions_text?: string | null;
          featured_rank?: number | null;
          id?: string;
          material_disclosure?: string | null;
          mrp_paise?: number;
          occasion?: ProductOccasion | null;
          plating_disclosure?: string | null;
          price_paise?: number;
          primary_color?: string | null;
          seo_description?: string | null;
          seo_title?: string | null;
          sku?: string;
          slug?: string;
          status?: CatalogStatus;
          title?: string;
          updated_at?: string;
          weight_grams?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          id: string;
          phone: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          display_name?: string;
          id: string;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          id?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      promotion_redemptions: {
        Row: {
          created_at: string;
          discount_paise: number;
          id: string;
          idempotency_key: string;
          order_reference: string;
          promotion_id: string;
          status: string;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          discount_paise: number;
          id?: string;
          idempotency_key: string;
          order_reference: string;
          promotion_id: string;
          status?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          discount_paise?: number;
          id?: string;
          idempotency_key?: string;
          order_reference?: string;
          promotion_id?: string;
          status?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      promotions: {
        Row: {
          active: boolean;
          code: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          discount_type: string;
          discount_value: number;
          expires_at: string;
          id: string;
          max_discount_paise: number;
          min_order_paise: number;
          per_user_limit: number;
          stackable: boolean;
          starts_at: string;
          updated_at: string;
          updated_by: string | null;
          usage_limit: number;
          used_count: number;
        };
        Insert: {
          active?: boolean;
          code: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          discount_type: string;
          discount_value: number;
          expires_at: string;
          id?: string;
          max_discount_paise: number;
          min_order_paise?: number;
          per_user_limit?: number;
          stackable?: boolean;
          starts_at?: string;
          updated_at?: string;
          updated_by?: string | null;
          usage_limit: number;
          used_count?: number;
        };
        Update: {
          active?: boolean;
          code?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          discount_type?: string;
          discount_value?: number;
          expires_at?: string;
          id?: string;
          max_discount_paise?: number;
          min_order_paise?: number;
          per_user_limit?: number;
          stackable?: boolean;
          starts_at?: string;
          updated_at?: string;
          updated_by?: string | null;
          usage_limit?: number;
          used_count?: number;
        };
        Relationships: [];
      };
      refunds: {
        Row: {
          amount_paise: number;
          created_at: string;
          currency: string;
          id: string;
          initiated_by: string | null;
          order_id: string;
          payment_id: string;
          processed_at: string | null;
          provider: string;
          provider_refund_id: string | null;
          reason: string | null;
          status: RefundStatus;
          updated_at: string;
        };
        Insert: {
          amount_paise: number;
          created_at?: string;
          currency?: string;
          id?: string;
          initiated_by?: string | null;
          order_id: string;
          payment_id: string;
          processed_at?: string | null;
          provider: string;
          provider_refund_id?: string | null;
          reason?: string | null;
          status?: RefundStatus;
          updated_at?: string;
        };
        Update: {
          amount_paise?: number;
          created_at?: string;
          currency?: string;
          id?: string;
          initiated_by?: string | null;
          order_id?: string;
          payment_id?: string;
          processed_at?: string | null;
          provider?: string;
          provider_refund_id?: string | null;
          reason?: string | null;
          status?: RefundStatus;
          updated_at?: string;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          author_display_name: string;
          body: string;
          created_at: string;
          id: string;
          moderated_at: string | null;
          moderated_by: string | null;
          moderation_notes: string | null;
          moderation_state: string;
          order_reference: string | null;
          product_id: string;
          rating: number;
          title: string | null;
          updated_at: string;
          user_id: string | null;
          verified_purchase: boolean;
        };
        Insert: {
          author_display_name: string;
          body: string;
          created_at?: string;
          id?: string;
          moderated_at?: string | null;
          moderated_by?: string | null;
          moderation_notes?: string | null;
          moderation_state?: string;
          order_reference?: string | null;
          product_id: string;
          rating: number;
          title?: string | null;
          updated_at?: string;
          user_id?: string | null;
          verified_purchase?: boolean;
        };
        Update: {
          author_display_name?: string;
          body?: string;
          created_at?: string;
          id?: string;
          moderated_at?: string | null;
          moderated_by?: string | null;
          moderation_notes?: string | null;
          moderation_state?: string;
          order_reference?: string | null;
          product_id?: string;
          rating?: number;
          title?: string | null;
          updated_at?: string;
          user_id?: string | null;
          verified_purchase?: boolean;
        };
        Relationships: [];
      };
      staff_members: {
        Row: {
          active: boolean;
          assigned_by: string | null;
          created_at: string;
          role: StaffRole;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          active?: boolean;
          assigned_by?: string | null;
          created_at?: string;
          role: StaffRole;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          active?: boolean;
          assigned_by?: string | null;
          created_at?: string;
          role?: StaffRole;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      webhook_events: {
        Row: {
          attempt_count: number;
          event_type: string;
          id: string;
          order_id: string | null;
          processed_at: string | null;
          processing_status: WebhookProcessingStatus;
          provider: string;
          provider_event_id: string;
          provider_order_id: string | null;
          provider_payment_id: string | null;
          received_at: string;
          safe_error_code: string | null;
          safe_summary: Json;
        };
        Insert: {
          attempt_count?: number;
          event_type: string;
          id?: string;
          order_id?: string | null;
          processed_at?: string | null;
          processing_status?: WebhookProcessingStatus;
          provider: string;
          provider_event_id: string;
          provider_order_id?: string | null;
          provider_payment_id?: string | null;
          received_at?: string;
          safe_error_code?: string | null;
          safe_summary?: Json;
        };
        Update: {
          attempt_count?: number;
          event_type?: string;
          id?: string;
          order_id?: string | null;
          processed_at?: string | null;
          processing_status?: WebhookProcessingStatus;
          provider?: string;
          provider_event_id?: string;
          provider_order_id?: string | null;
          provider_payment_id?: string | null;
          received_at?: string;
          safe_error_code?: string | null;
          safe_summary?: Json;
        };
        Relationships: [];
      };
      wishlist_items: {
        Row: {
          created_at: string;
          id: string;
          product_id: string;
          user_id: string;
          wishlist_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          product_id: string;
          user_id: string;
          wishlist_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          product_id?: string;
          user_id?: string;
          wishlist_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wishlist_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wishlist_items_wishlist_id_fkey";
            columns: ["wishlist_id"];
            isOneToOne: false;
            referencedRelation: "wishlists";
            referencedColumns: ["id"];
          },
        ];
      };
      wishlists: {
        Row: {
          created_at: string;
          id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      published_variant_availability: {
        Row: {
          in_stock: boolean;
          variant_id: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      adjust_variant_stock: {
        Args: {
          p_delta: number;
          p_idempotency_key: string;
          p_order_ref?: string | null;
          p_reason: string;
          p_variant_id: string;
        };
        Returns: {
          duplicate: boolean;
          movement_id: string;
          reserved_quantity: number;
          stock_quantity: number;
          variant_id: string;
        }[];
      };
      apply_payment_outcome_atomic: {
        Args: {
          p_amount_paise: number;
          p_currency: string;
          p_order_id: string;
          p_outcome: string;
          p_payment_method_type?: string | null;
          p_provider_order_id: string;
          p_provider_payment_id: string;
          p_safe_error_code?: string | null;
          p_safe_error_message?: string | null;
          p_signature_verified: boolean;
          p_source: string;
        };
        Returns: {
          applied: boolean;
          disposition: string;
          order_id: string;
          order_status: OrderStatus;
          payment_status: PaymentStatus;
        }[];
      };
      bind_razorpay_order_atomic: {
        Args: {
          p_amount_paise: number;
          p_currency: string;
          p_order_id: string;
          p_provider_order_id: string;
        };
        Returns: {
          attempt_number: number;
          payment_id: string;
          provider_order_id: string;
        }[];
      };
      create_order_from_quote_atomic: {
        Args: {
          p_guest_token_hash?: string | null;
          p_idempotency_key: string;
          p_payment_method?: string | null;
          p_quote_id: string;
          p_user_id?: string | null;
        };
        Returns: {
          currency: string;
          duplicate: boolean;
          order_id: string;
          order_number: string;
          payment_method: OrderPaymentMethod;
          payment_status: PaymentStatus;
          status: OrderStatus;
          total_paise: number;
        }[];
      };
      current_staff_role: {
        Args: Record<PropertyKey, never>;
        Returns: StaffRole | null;
      };
      generate_thrisus_order_number: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      is_staff: {
        Args: {
          required_roles?: StaffRole[] | null;
        };
        Returns: boolean;
      };
      prepare_order_payment_retry_atomic: {
        Args: {
          p_guest_token_hash?: string | null;
          p_order_id: string;
          p_user_id?: string | null;
        };
        Returns: {
          currency: string;
          order_id: string;
          order_number: string;
          total_paise: number;
        }[];
      };
      record_refund_event_atomic: {
        Args: {
          p_amount_paise: number;
          p_currency: string;
          p_order_id: string;
          p_payment_id: string;
          p_provider_refund_id: string;
          p_reason?: string | null;
          p_status: RefundStatus;
        };
        Returns: string;
      };
      redeem_promotion_atomic: {
        Args: {
          p_code: string;
          p_idempotency_key: string;
          p_order_reference: string;
          p_subtotal_paise: number;
          p_user_id?: string | null;
        };
        Returns: {
          discount_paise: number;
          duplicate: boolean;
          promotion_id: string;
          redemption_id: string;
          remaining_uses: number;
        }[];
      };
      release_expired_inventory_reservations: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      release_quote_reservations: {
        Args: {
          p_quote_id: string;
        };
        Returns: number;
      };
      reserve_quote_inventory_atomic: {
        Args: {
          p_idempotency_key: string;
          p_quote_id: string;
          p_ttl_seconds?: number;
        };
        Returns: {
          duplicate: boolean;
          item_count: number;
          quote_id: string;
          reserved_expires_at: string;
        }[];
      };
      set_default_address: {
        Args: {
          p_address_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      catalog_status: CatalogStatus;
      image_role: ImageRole;
      order_payment_method: OrderPaymentMethod;
      order_status: OrderStatus;
      payment_status: PaymentStatus;
      refund_status: RefundStatus;
      staff_role: StaffRole;
      webhook_processing_status: WebhookProcessingStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type StaffMemberRow = Database["public"]["Tables"]["staff_members"]["Row"];
export type AddressRow = Database["public"]["Tables"]["addresses"]["Row"];
export type WishlistRow = Database["public"]["Tables"]["wishlists"]["Row"];
export type WishlistItemRow = Database["public"]["Tables"]["wishlist_items"]["Row"];
export type AuditLogRow = Database["public"]["Tables"]["audit_log"]["Row"];
export type OrderRow = Database["public"]["Tables"]["orders"]["Row"];
export type OrderItemRow = Database["public"]["Tables"]["order_items"]["Row"];
export type PaymentRow = Database["public"]["Tables"]["payments"]["Row"];
export type RefundRow = Database["public"]["Tables"]["refunds"]["Row"];
export type WebhookEventRow = Database["public"]["Tables"]["webhook_events"]["Row"];
