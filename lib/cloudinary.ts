import { v2 as cloudinary } from "cloudinary";

// Configure once at module load — credentials come from .env.local.
// SECURITY: these secrets are server-only and must never reach the client.
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
  api_key: process.env.CLOUDINARY_API_KEY!,
  api_secret: process.env.CLOUDINARY_API_SECRET!,
});

/** Folders we organise media into. Cloudinary is the ONLY media store (no S3). */
export type CloudinaryFolder =
  | "products"
  | "billboards"
  | "categories"
  | "deals"
  | "payments"
  | "profiles";

export interface UploadedImage {
  /** Full HTTPS delivery URL (store in DB for rendering). */
  secureUrl: string;
  /** Cloudinary public_id (store in DB so the asset can be deleted/replaced). */
  publicId: string;
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

/**
 * Validate an uploaded file before sending it to Cloudinary.
 * Throws an Error (message is safe to surface) if the file is invalid.
 */
export function assertValidImage(file: File): void {
  if (!file || typeof file === "string") throw new Error("No file provided");
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    throw new Error("Unsupported image type. Use JPG, PNG, WEBP, AVIF, or GIF.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Image is too large. Maximum size is 5 MB.");
  }
}

/**
 * Upload a file buffer to Cloudinary and return BOTH the secure URL and the
 * public_id. Persist both: the URL for rendering, the public_id for later
 * deletion/replacement (see Cloudinary Rules in CLAUDE.md).
 */
export async function uploadImage(
  buffer: Buffer,
  folder: CloudinaryFolder
): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        fetch_format: "auto", // best format (e.g. WebP) per browser
        quality: "auto", // best quality/size tradeoff
      },
      (error, result) => {
        if (error || !result) {
          return reject(error ?? new Error("Cloudinary upload returned no result"));
        }
        resolve({ secureUrl: result.secure_url, publicId: result.public_id });
      }
    );
    uploadStream.end(buffer);
  });
}

/**
 * Backward-compatible helper returning only the delivery URL.
 * Prefer {@link uploadImage} for new code so the public_id is stored too.
 */
export async function uploadToCloudinary(
  buffer: Buffer,
  folder: CloudinaryFolder
): Promise<string> {
  const { secureUrl } = await uploadImage(buffer, folder);
  return secureUrl;
}

/** Delete an asset by its Cloudinary public_id (preferred — exact + reliable). */
export async function deleteByPublicId(publicId: string): Promise<void> {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch {
    console.error(`[Cloudinary] Failed to delete public_id: ${publicId}`);
  }
}

/**
 * Delete an image by its full delivery URL. Fallback for legacy records that
 * stored only the URL and no public_id (see MR-4). Parses the public_id out of
 * the URL. Best-effort — never throws.
 */
export async function deleteFromCloudinary(imageUrl: string): Promise<void> {
  // URL: https://res.cloudinary.com/<cloud>/image/upload/v<ver>/<folder>/<id>.<ext>
  try {
    const url = new URL(imageUrl);
    const parts = url.pathname.split("/");
    const uploadIndex = parts.indexOf("upload");
    if (uploadIndex === -1) return; // not a Cloudinary URL; skip

    const afterUpload = parts.slice(uploadIndex + 1);
    const withoutVersion = afterUpload[0]?.match(/^v\d+$/)
      ? afterUpload.slice(1)
      : afterUpload;

    const publicId = withoutVersion.join("/").replace(/\.[^/.]+$/, "");
    if (publicId) await cloudinary.uploader.destroy(publicId);
  } catch {
    console.error(`[Cloudinary] Failed to delete image: ${imageUrl}`);
  }
}

export default cloudinary;
