"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  MAX_PRODUCT_IMAGES,
  productIdSchema,
  productInquirySchema,
  productSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import {
  fetchProductDetail,
} from "@/lib/marketplace";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession, type SessionContext } from "@/lib/session";
import {
  processImageFile,
  removeStorageObjects,
  type ProcessedImageResult,
} from "@/lib/storage";
import {
  dictionaryError,
  formString,
  parseWithSchema,
  type FormState,
} from "@/lib/validation";

type SupabaseSessionClient = NonNullable<SessionContext["supabase"]>;

function guardSession(
  session: SessionContext,
  dict: Parameters<typeof dictionaryError>[0],
): { ok: true; supabase: SupabaseSessionClient; userId: string } | { ok: false; message: string } {
  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  return { ok: true, supabase: session.supabase, userId: session.user.id };
}

function parseNumberField(formData: FormData, key: string): number {
  const raw = formString(formData, key).trim().replace(",", ".");
  if (!raw) return Number.NaN;
  return Number(raw);
}

function collectImageFiles(formData: FormData): File[] {
  return formData
    .getAll("images")
    .filter(
      (entry): entry is File =>
        typeof File !== "undefined" && entry instanceof File && entry.size > 0,
    );
}

async function processImages(files: File[]): Promise<
  { ok: true; files: Extract<ProcessedImageResult, { ok: true }>[] } | { ok: false; errorKey: string }
> {
  const processed: Extract<ProcessedImageResult, { ok: true }>[] = [];
  for (const file of files) {
    const result = await processImageFile(file, { maxDimension: 2000 });
    if (!result.ok) return { ok: false, errorKey: result.errorKey };
    processed.push(result);
  }
  return { ok: true, files: processed };
}

function revalidateMarketplace(locale: string, productId?: string) {
  revalidatePath(`/${locale}/marketplace`);
  if (productId) {
    revalidatePath(`/${locale}/marketplace/${productId}`);
    revalidatePath(`/${locale}/marketplace/${productId}/edit`);
  }
}

export async function createProductAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("marketplace:create_product", guard.userId, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    productSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      productType: formString(formData, "productType"),
      price: parseNumberField(formData, "price"),
      status: formString(formData, "status") || "draft",
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const status = parsed.data.status === "published" ? "published" : "draft";
  const files = collectImageFiles(formData);
  if (files.length > MAX_PRODUCT_IMAGES) {
    return { status: "error", message: dictionaryError(dict, "product_images_max") };
  }
  const processed = await processImages(files);
  if (!processed.ok) {
    return { status: "error", message: dictionaryError(dict, processed.errorKey) };
  }

  const { data: inserted, error: insertError } = await guard.supabase
    .from("products")
    .insert({
      created_by: guard.userId,
      title: parsed.data.title,
      description: parsed.data.description,
      product_type: parsed.data.productType,
      price: parsed.data.price,
      status,
    })
    .select("id")
    .single();
  if (insertError || !inserted) {
    return {
      status: "error",
      message: getErrorMessage(dict, insertError, "product_save_failed"),
    };
  }
  const productId = (inserted as { id: string }).id;
  const uploaded: string[] = [];

  for (let index = 0; index < processed.files.length; index += 1) {
    const file = processed.files[index];
    const path = `${guard.userId}/${productId}/${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await guard.supabase.storage
      .from("products")
      .upload(path, file.buffer, {
        contentType: file.contentType,
        upsert: false,
        cacheControl: "31536000",
      });
    if (uploadError) {
      await removeStorageObjects(guard.supabase, "products", uploaded);
      await guard.supabase.from("products").delete().eq("id", productId);
      return { status: "error", message: dictionaryError(dict, "product_storage_failed") };
    }
    uploaded.push(path);
    const { error: mediaError } = await guard.supabase.from("product_media").insert({
      product_id: productId,
      storage_path: path,
      position: index,
    });
    if (mediaError) {
      await removeStorageObjects(guard.supabase, "products", uploaded);
      await guard.supabase.from("products").delete().eq("id", productId);
      return {
        status: "error",
        message: getErrorMessage(dict, mediaError, "product_upload_failed"),
      };
    }
  }

  revalidateMarketplace(locale, productId);
  redirect(`/${locale}/marketplace/${productId}?created=1`);
}

export async function updateProductAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("marketplace:update_product", guard.userId, 40, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    productIdSchema,
    formString(formData, "productId"),
    dict,
  );
  if (!parsedId.success) return { status: "error", message: parsedId.message };
  const productId = parsedId.data;

  const existing = await fetchProductDetail(guard.supabase, productId);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "product_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const parsed = parseWithSchema(
    productSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      productType: formString(formData, "productType") || existing.productType,
      price: parseNumberField(formData, "price"),
      status: formString(formData, "status") || existing.status,
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const { data: existingMedia } = await guard.supabase
    .from("product_media")
    .select("id, position")
    .eq("product_id", productId);
  const mediaRows = (existingMedia ?? []) as Array<{ id: string; position: number }>;
  const files = collectImageFiles(formData);
  if (files.length + mediaRows.length > MAX_PRODUCT_IMAGES) {
    return { status: "error", message: dictionaryError(dict, "product_images_max") };
  }
  const processed = await processImages(files);
  if (!processed.ok) {
    return { status: "error", message: dictionaryError(dict, processed.errorKey) };
  }

  const uploaded: string[] = [];
  let nextPosition =
    mediaRows.reduce((max, row) => Math.max(max, row.position), -1) + 1;

  for (const file of processed.files) {
    const path = `${guard.userId}/${productId}/${crypto.randomUUID()}.webp`;
    const { error: uploadError } = await guard.supabase.storage
      .from("products")
      .upload(path, file.buffer, {
        contentType: file.contentType,
        upsert: false,
        cacheControl: "31536000",
      });
    if (uploadError) {
      await removeStorageObjects(guard.supabase, "products", uploaded);
      return { status: "error", message: dictionaryError(dict, "product_storage_failed") };
    }
    uploaded.push(path);
  }

  const { error: updateError } = await guard.supabase
    .from("products")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      product_type: parsed.data.productType,
      price: parsed.data.price,
      status: parsed.data.status,
    })
    .eq("id", productId);
  if (updateError) {
    await removeStorageObjects(guard.supabase, "products", uploaded);
    return {
      status: "error",
      message: getErrorMessage(dict, updateError, "product_save_failed"),
    };
  }

  for (let i = 0; i < uploaded.length; i += 1) {
    const { error: mediaError } = await guard.supabase.from("product_media").insert({
      product_id: productId,
      storage_path: uploaded[i],
      position: nextPosition,
    });
    nextPosition += 1;
    if (mediaError) {
      await removeStorageObjects(guard.supabase, "products", uploaded);
      return {
        status: "error",
        message: getErrorMessage(dict, mediaError, "product_upload_failed"),
      };
    }
  }

  revalidateMarketplace(locale, productId);
  redirect(`/${locale}/marketplace/${productId}?updated=1`);
}

export async function deleteProductImageAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("marketplace:delete_image", guard.userId, 60, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedProduct = parseWithSchema(productIdSchema, formString(formData, "productId"), dict);
  const parsedMedia = parseWithSchema(productIdSchema, formString(formData, "mediaId"), dict);
  if (!parsedProduct.success) return { status: "error", message: parsedProduct.message };
  if (!parsedMedia.success) return { status: "error", message: parsedMedia.message };

  const existing = await fetchProductDetail(guard.supabase, parsedProduct.data);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "product_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const { data: media, error: mediaFetchError } = await guard.supabase
    .from("product_media")
    .select("id, storage_path")
    .eq("id", parsedMedia.data)
    .eq("product_id", parsedProduct.data)
    .maybeSingle();
  if (mediaFetchError || !media) {
    return { status: "error", message: dictionaryError(dict, "product_not_found") };
  }
  const storagePath = (media as { storage_path: string }).storage_path;
  const { error } = await guard.supabase
    .from("product_media")
    .delete()
    .eq("id", parsedMedia.data);
  if (error) {
    return { status: "error", message: getErrorMessage(dict, error, "product_delete_failed") };
  }
  await removeStorageObjects(guard.supabase, "products", [storagePath]);
  revalidateMarketplace(locale, parsedProduct.data);
  return { status: "success", message: dict.marketplace.updatedSuccess };
}

export async function deleteProductAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("marketplace:delete_product", guard.userId, 20, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(productIdSchema, formString(formData, "productId"), dict);
  if (!parsedId.success) return { status: "error", message: parsedId.message };
  const productId = parsedId.data;

  const existing = await fetchProductDetail(guard.supabase, productId);
  if (!existing) {
    return { status: "error", message: dictionaryError(dict, "product_not_found") };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const { data: mediaRows } = await guard.supabase
    .from("product_media")
    .select("storage_path")
    .eq("product_id", productId);
  const paths = ((mediaRows ?? []) as Array<{ storage_path: string }>).map(
    (row) => row.storage_path,
  );

  const { error } = await guard.supabase.from("products").delete().eq("id", productId);
  if (error) {
    return { status: "error", message: getErrorMessage(dict, error, "product_delete_failed") };
  }
  await removeStorageObjects(guard.supabase, "products", paths);
  revalidateMarketplace(locale, productId);
  redirect(`/${locale}/marketplace?deleted=1`);
}

export async function sendProductInquiryAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();
  const guard = guardSession(session, dict);
  if (!guard.ok) return { status: "error", message: guard.message };
  if (!enforceUserRateLimit("marketplace:inquiry", guard.userId, 20, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    productInquirySchema,
    {
      productId: formString(formData, "productId"),
      message: formString(formData, "message"),
    },
    dict,
  );
  if (!parsed.success) return { status: "error", message: parsed.message };

  const product = await fetchProductDetail(guard.supabase, parsed.data.productId);
  if (!product) {
    return { status: "error", message: dictionaryError(dict, "product_not_found") };
  }
  if (product.isSeller) {
    return { status: "error", message: dict.errors.not_authorized };
  }
  if (product.status !== "published" && product.status !== "sold_out") {
    return { status: "error", message: dictionaryError(dict, "product_not_found") };
  }

  const { error } = await guard.supabase.from("product_inquiries").insert({
    product_id: parsed.data.productId,
    buyer_id: guard.userId,
    message: parsed.data.message,
  });
  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "product_inquiry_failed"),
    };
  }
  revalidateMarketplace(locale, parsed.data.productId);
  return { status: "success", message: dict.marketplace.detail.contactSuccess };
}
