import { v2 as cloudinary } from "cloudinary";

// Configure once at module load — credentials come from .env.local
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
  api_key: process.env.CLOUDINARY_API_KEY!,
  api_secret: process.env.CLOUDINARY_API_SECRET!,
});

/**
 * Upload a file buffer to Cloudinary.
 * @param buffer  - Raw file data as a Node.js Buffer
 * @param folder  - Cloudinary folder to organise assets (e.g. "products" | "billboards")
 * @returns       The full HTTPS delivery URL (stored directly in the DB)
 */
export async function uploadToCloudinary(
  buffer: Buffer,
  folder: "products" | "billboards"
): Promise<string> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        // Automatically choose best format (WebP on supporting browsers)
        fetch_format: "auto",
        // Automatically choose best quality
        quality: "auto",
      },
      (error, result) => {
        if (error || !result) {
          return reject(error ?? new Error("Cloudinary upload returned no result"));
        }
        resolve(result.secure_url);
      }
    );

    uploadStream.end(buffer);
  });
}

/**
 * Delete an image from Cloudinary by its full delivery URL.
 * Extracts the public_id automatically from the URL so callers
 * don't need to track it separately.
 *
 * @param imageUrl - The full `https://res.cloudinary.com/...` URL stored in the DB
 */
export async function deleteFromCloudinary(imageUrl: string): Promise<void> {
  // URL format: https://res.cloudinary.com/<cloud>/image/upload/v<ver>/<folder>/<id>.<ext>
  // We need: <folder>/<id>   (no extension, no version segment)
  try {
    const url = new URL(imageUrl);
    // pathname: /cloud_name/image/upload/v1234567890/folder/filename.jpg
    const parts = url.pathname.split("/");
    // Find the "upload" segment index, then take everything after the version segment
    const uploadIndex = parts.indexOf("upload");
    if (uploadIndex === -1) return; // Not a valid Cloudinary URL; skip silently

    // parts after "upload": ["v1234567890", "folder", "filename.jpg"]
    const afterUpload = parts.slice(uploadIndex + 1);
    // Skip the version segment if it starts with "v" followed by digits
    const withoutVersion = afterUpload[0].match(/^v\d+$/)
      ? afterUpload.slice(1)
      : afterUpload;

    // Join and strip the file extension to get the public_id
    const publicId = withoutVersion.join("/").replace(/\.[^/.]+$/, "");

    await cloudinary.uploader.destroy(publicId);
  } catch {
    // Log but don't throw — a failed delete shouldn't break the overall request
    console.error(`[Cloudinary] Failed to delete image: ${imageUrl}`);
  }
}

export default cloudinary;
