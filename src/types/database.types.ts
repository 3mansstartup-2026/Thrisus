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
