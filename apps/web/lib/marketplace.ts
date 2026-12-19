import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProductStatus, ProductType } from "@midad/shared";

export interface ProductView {
  id: string;
  createdBy: string;
  sellerUsername: string;
  sellerDisplayName: string;
  sellerAvatarUrl: string | null;
  title: string;
  description: string;
  productType: ProductType;
  price: number;
  status: ProductStatus;
  coverPath: string | null;
  createdAt: string;
  updatedAt: string;
  isManager: boolean;
}

interface RawProductRow {
  id: string;
  created_by: string;
  seller_username: string;
  seller_display_name: string;
  seller_avatar_url: string | null;
  title: string;
  description: string;
  product_type: ProductType;
  price: number | string;
  status: ProductStatus;
  cover_path: string | null;
  created_at: string;
  updated_at: string;
  is_manager: boolean | null;
}

export interface ProductDetailView extends ProductView {
  isSeller: boolean;
}

function mapProduct(row: RawProductRow): ProductView {
  return {
    id: row.id,
    createdBy: row.created_by,
    sellerUsername: row.seller_username,
    sellerDisplayName: row.seller_display_name,
    sellerAvatarUrl: row.seller_avatar_url,
    title: row.title,
    description: row.description,
    productType: row.product_type,
    price: Number(row.price),
    status: row.status,
    coverPath: row.cover_path,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isManager: Boolean(row.is_manager),
  };
}

export async function fetchProducts(
  supabase: SupabaseClient,
  options: { productType?: string | null; query?: string | null; limit?: number } = {},
): Promise<{ rows: ProductView[]; failed: boolean }> {
  const { data, error } = await supabase.rpc("get_products", {
    p_type: options.productType ?? null,
    p_query: options.query ?? null,
    p_limit: options.limit ?? 24,
  });
  if (error || !Array.isArray(data)) {
    return { rows: [], failed: Boolean(error) };
  }
  return {
    rows: (data as unknown as RawProductRow[]).map(mapProduct),
    failed: false,
  };
}

export async function fetchProductDetail(
  supabase: SupabaseClient,
  productId: string,
): Promise<ProductDetailView | null> {
  const { data, error } = await supabase.rpc("get_product_detail", {
    p_product_id: productId,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | (RawProductRow & { is_seller: boolean | null })
    | undefined;
  if (!row) return null;
  return { ...mapProduct(row), isSeller: Boolean(row.is_seller) };
}

export async function fetchSellerProducts(
  supabase: SupabaseClient,
  username: string,
  limit = 24,
): Promise<ProductView[]> {
  const { data, error } = await supabase.rpc("get_seller_products", {
    p_username: username,
    p_limit: limit,
  });
  if (error || !Array.isArray(data)) return [];
  return (data as unknown as RawProductRow[]).map(mapProduct);
}

export interface ProductMediaView {
  id: string;
  storagePath: string;
  position: number;
}

export async function fetchProductMedia(
  supabase: SupabaseClient,
  productId: string,
): Promise<ProductMediaView[]> {
  const { data, error } = await supabase
    .from("product_media")
    .select("id, storage_path, position")
    .eq("product_id", productId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  if (error || !Array.isArray(data)) return [];
  return (data as Array<{ id: string; storage_path: string; position: number }>).map(
    (row) => ({
      id: row.id,
      storagePath: row.storage_path,
      position: row.position,
    }),
  );
}

export interface ProductInquiryView {
  id: string;
  productId: string;
  buyerId: string;
  buyerUsername: string;
  buyerDisplayName: string;
  buyerAvatarUrl: string | null;
  message: string;
  createdAt: string;
}

export async function fetchProductInquiries(
  supabase: SupabaseClient,
  productId: string,
): Promise<ProductInquiryView[]> {
  const { data, error } = await supabase.rpc("get_product_inquiries", {
    p_product_id: productId,
  });
  if (error || !Array.isArray(data)) return [];
  return (
    data as unknown as Array<{
      id: string;
      product_id: string;
      buyer_id: string;
      buyer_username: string;
      buyer_display_name: string;
      buyer_avatar_url: string | null;
      message: string;
      created_at: string;
    }>
  ).map((row) => ({
    id: row.id,
    productId: row.product_id,
    buyerId: row.buyer_id,
    buyerUsername: row.buyer_username,
    buyerDisplayName: row.buyer_display_name,
    buyerAvatarUrl: row.buyer_avatar_url,
    message: row.message,
    createdAt: row.created_at,
  }));
}

export interface SellerProfileView {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
}

export async function fetchPublicSellerProfile(
  supabase: SupabaseClient,
  username: string,
): Promise<SellerProfileView | null> {
  const { data, error } = await supabase.rpc("get_public_profile", {
    p_username: username,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        username: string;
        display_name: string;
        avatar_url: string | null;
        bio: string | null;
      }
    | undefined;
  if (!row) return null;
  return {
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    bio: row.bio,
  };
}
