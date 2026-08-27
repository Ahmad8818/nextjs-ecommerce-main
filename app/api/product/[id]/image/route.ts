import { db } from "@/lib/db";
import { deleteByPublicId, deleteFromCloudinary } from "@/lib/cloudinary";
import { requireAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";

/**
 * DELETE /api/product/[id]/image
 *
 * Permanently removes a single image from a product:
 *  - strips the URL + publicId from the product record in the DB
 *  - deletes the asset from Cloudinary
 *
 * Body (JSON):
 *   { publicId?: string; url?: string }
 *
 * At least one of `publicId` or `url` is required.
 * Responds 400 if the product would be left with 0 images (guard rail).
 */
export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;

  let body: { publicId?: string; url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { publicId, url } = body;
  if (!publicId && !url) {
    return NextResponse.json(
      { error: "Provide at least one of publicId or url" },
      { status: 400 }
    );
  }

  try {
    // 1. Load current images
    const product = await db.product.findUnique({
      where: { id },
      select: { imageURLs: true, imagePublicIds: true },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const currentURLs: string[] = product.imageURLs ?? [];
    const currentPublicIds: string[] = product.imagePublicIds ?? [];

    // 2. Find the index of the image to remove (match by publicId first, then URL)
    let removeIndex = -1;
    if (publicId) {
      removeIndex = currentPublicIds.findIndex((pid) => pid === publicId);
    }
    if (removeIndex === -1 && url) {
      removeIndex = currentURLs.findIndex((u) => u === url);
    }

    if (removeIndex === -1) {
      return NextResponse.json(
        { error: "Image not found on this product" },
        { status: 404 }
      );
    }

    // 3. Guard: product must keep at least 1 image
    if (currentURLs.length <= 1) {
      return NextResponse.json(
        { error: "Cannot remove the last image. A product must have at least one image." },
        { status: 400 }
      );
    }

    // 4. Build updated arrays
    const newURLs = currentURLs.filter((_, i) => i !== removeIndex);
    const newPublicIds = currentPublicIds.filter((_, i) => i !== removeIndex);

    // 5. Persist to DB first — if this fails we abort before touching Cloudinary
    await db.product.update({
      where: { id },
      data: { imageURLs: newURLs, imagePublicIds: newPublicIds },
    });

    // 6. Delete from Cloudinary (best-effort — DB is already clean)
    const pidToDelete = currentPublicIds[removeIndex];
    const urlToDelete = currentURLs[removeIndex];
    if (pidToDelete) {
      await deleteByPublicId(pidToDelete);
    } else if (urlToDelete) {
      await deleteFromCloudinary(urlToDelete);
    }

    return NextResponse.json({ message: "Image deleted successfully" });
  } catch (error) {
    console.error("[PRODUCT_IMAGE_DELETE]", error);
    return NextResponse.json(
      { error: "Failed to delete image" },
      { status: 500 }
    );
  }
}
