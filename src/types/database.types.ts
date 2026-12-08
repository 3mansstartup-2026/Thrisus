export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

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
          actor_user_id: string;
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
          actor_user_id: string;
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
          actor_user_id?: string;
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
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          discount_paise: number;
          id?: string;
          idempotency_key: string;
          order_reference: string;
          promotion_id: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          discount_paise?: number;
          id?: string;
          idempotency_key?: string;
          order_reference?: string;
          promotion_id?: string;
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
      current_staff_role: {
        Args: Record<PropertyKey, never>;
        Returns: StaffRole | null;
      };
      is_staff: {
        Args: {
          required_roles?: StaffRole[] | null;
        };
        Returns: boolean;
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
      staff_role: StaffRole;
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
