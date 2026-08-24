import { uploadImage, assertValidImage, type CloudinaryFolder } from "@/lib/cloudinary";

/**
 * HTTP-layer upload helpers shared by admin routes. Kept out of `route.ts`
 * files (which may only export HTTP handlers) and out of the service layer
 * (which shouldn't parse FormData). Routes call these, then hand the resulting
 * image refs to services.
 */

export interface ImageRef {
  url: string;
  publicId: string;
}

export interface MultipartBody {
  body: unknown;
  files: Record<string, ImageRef | null>;
}

/**
 * Parse a request that may be multipart (a `data` JSON blob + named image
 * files) or plain JSON. Named files present in `imageKeys` are validated and
 * uploaded to `folder`; absent ones resolve to null. JSON requests yield all
 * null file refs.
 */
export async function parseMultipart(
  req: Request,
  imageKeys: string[],
  folder: CloudinaryFolder
): Promise<MultipartBody> {
  const contentType = req.headers.get("content-type") || "";
  if (!contentType.includes("multipart/form-data")) {
    const files: Record<string, ImageRef | null> = {};
    for (const key of imageKeys) files[key] = null;
    return { body: await req.json(), files };
  }

  const fd = await req.formData();
  const dataStr = fd.get("data");
  const body = typeof dataStr === "string" ? JSON.parse(dataStr) : {};

  const files: Record<string, ImageRef | null> = {};
  for (const key of imageKeys) {
    const file = fd.get(key);
    if (file instanceof File && file.name) {
      assertValidImage(file);
      const buffer = Buffer.from(await file.arrayBuffer());
      const { secureUrl, publicId } = await uploadImage(buffer, folder);
      files[key] = { url: secureUrl, publicId };
    } else {
      files[key] = null;
    }
  }

  return { body, files };
}
