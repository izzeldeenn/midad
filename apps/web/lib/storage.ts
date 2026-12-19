import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  type AllowedImageMimeType,
} from "@midad/shared";

export type ProcessedImageResult =
  | {
      ok: true;
      buffer: Uint8Array;
      contentType: "image/webp";
      extension: "webp";
    }
  | { ok: false; errorKey: string };

function isAllowedImageMime(mime: string): mime is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime);
}

function hasExpectedSignature(
  mime: AllowedImageMimeType,
  bytes: Uint8Array,
): boolean {
  if (mime === "image/jpeg") {
    return (
      bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    );
  }
  if (mime === "image/png") {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return (
      bytes.length >= signature.length &&
      signature.every((value, index) => bytes[index] === value)
    );
  }
  if (mime === "image/webp") {
    return (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }
  if (mime === "image/avif") {
    if (bytes.length < 12) return false;
    const header = String.fromCharCode(...bytes.slice(4, 12));
    if (!header.startsWith("ftyp")) return false;
    const brands = String.fromCharCode(...bytes.slice(8)).toLowerCase();
    return (
      brands.includes("avif") || brands.includes("avis") || brands.includes("mif1")
    );
  }
  return false;
}

/**
 * Validates the uploaded image (declared MIME, size and file signature) and
 * re-encodes it to WebP with Sharp. Re-encoding auto-orients the image and
 * strips EXIF/XMP/IPTC metadata before the file is written to storage.
 */
export async function processImageFile(
  file: File,
  options?: { maxDimension?: number },
): Promise<ProcessedImageResult> {
  if (!file || file.size === 0) {
    return { ok: false, errorKey: "image_required" };
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return { ok: false, errorKey: "image_too_large" };
  }
  if (!isAllowedImageMime(file.type)) {
    return { ok: false, errorKey: "image_invalid_type" };
  }

  try {
    const inputBuffer = Buffer.from(await file.arrayBuffer());
    if (!hasExpectedSignature(file.type, inputBuffer)) {
      return { ok: false, errorKey: "image_invalid_content" };
    }

    const maxDimension = options?.maxDimension ?? 2560;
    const attempts = [
      { dimension: maxDimension, quality: 86 },
      { dimension: Math.min(maxDimension, 1920), quality: 78 },
    ];

    for (const attempt of attempts) {
      const output = await sharp(inputBuffer, {
        failOn: "error",
        limitInputPixels: 80_000_000,
        animated: false,
      })
        .rotate()
        .resize({
          width: attempt.dimension,
          height: attempt.dimension,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: attempt.quality, effort: 4 })
        .toBuffer();

      if (output.byteLength <= MAX_IMAGE_SIZE_BYTES) {
        return {
          ok: true,
          buffer: new Uint8Array(output),
          contentType: "image/webp",
          extension: "webp",
        };
      }
    }

    return { ok: false, errorKey: "image_too_large" };
  } catch {
    return { ok: false, errorKey: "image_invalid_content" };
  }
}

export async function getSignedUrls(
  supabase: SupabaseClient,
  bucket: "artworks" | "posts",
  paths: string[],
  expiresInSeconds = 3600,
): Promise<Record<string, string>> {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  if (uniquePaths.length === 0) return {};

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrls(uniquePaths, expiresInSeconds);

  if (error || !data) return {};

  const map: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      map[item.path] = item.signedUrl;
    }
  }
  return map;
}

export async function getSignedMediaUrls(
  supabase: SupabaseClient,
  paths: string[],
  expiresInSeconds = 3600,
): Promise<Record<string, string>> {
  return getSignedUrls(supabase, "artworks", paths, expiresInSeconds);
}

export async function getSignedPostMediaUrls(
  supabase: SupabaseClient,
  paths: string[],
  expiresInSeconds = 3600,
): Promise<Record<string, string>> {
  return getSignedUrls(supabase, "posts", paths, expiresInSeconds);
}

export function storagePathFromPublicUrl(bucket: string, url: string | null): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  const rawPath = url.slice(index + marker.length).split("?")[0];
  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}

export async function removeStorageObjects(
  supabase: SupabaseClient,
  bucket: string,
  paths: string[],
): Promise<void> {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  if (uniquePaths.length === 0) return;
  try {
    await supabase.storage.from(bucket).remove(uniquePaths);
  } catch {
    // Storage cleanup failures should not block the primary database action.
  }
}

export async function removeUserStorageFolders(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  try {
    const { data: avatarFiles } = await supabase.storage
      .from("avatars")
      .list(userId, { limit: 100 });
    const avatarPaths = (avatarFiles ?? [])
      .filter((file) => Boolean(file.id))
      .map((file) => `${userId}/${file.name}`);
    if (avatarPaths.length > 0) {
      await supabase.storage.from("avatars").remove(avatarPaths);
    }
  } catch {
    // Best-effort cleanup.
  }

  try {
    const { data: artworkFolders } = await supabase.storage
      .from("artworks")
      .list(userId, { limit: 100 });
    const mediaPaths: string[] = [];
    for (const folder of artworkFolders ?? []) {
      if (!folder.name) continue;
      const folderPath = `${userId}/${folder.name}`;
      const { data: files } = await supabase.storage
        .from("artworks")
        .list(folderPath, { limit: 100 });
      for (const file of files ?? []) {
        if (file.name) mediaPaths.push(`${folderPath}/${file.name}`);
      }
    }
    if (mediaPaths.length > 0) {
      await supabase.storage.from("artworks").remove(mediaPaths);
    }
  } catch {
    // Best-effort cleanup.
  }

  try {
    const { data: postFolders } = await supabase.storage
      .from("posts")
      .list(userId, { limit: 100 });
    const postPaths: string[] = [];
    for (const folder of postFolders ?? []) {
      if (!folder.name) continue;
      const folderPath = `${userId}/${folder.name}`;
      const { data: files } = await supabase.storage
        .from("posts")
        .list(folderPath, { limit: 100 });
      for (const file of files ?? []) {
        if (file.name) postPaths.push(`${folderPath}/${file.name}`);
      }
    }
    if (postPaths.length > 0) {
      await supabase.storage.from("posts").remove(postPaths);
    }
  } catch {
    // Best-effort cleanup.
  }
}
