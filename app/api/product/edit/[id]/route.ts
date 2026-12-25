import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import {
  uploadImage,
  assertValidImage,
  deleteByPublicId,
  deleteFromCloudinary,
} from "@/lib/cloudinary";
import { badRequest, fromZod, ok, serverError } from "@/lib/api-response";
import { productUpdateSchema } from "@/lib/validations/catalog";
import { updateProduct } from "@/lib/services/product-service";

/** Admin: fetch a product for editing (raw fields + variants + sizes). */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    const product = await db.product.findUnique({
      where: { id },
      include: {
        variants: { orderBy: { createdAt: "asc" } },
        productSizes: { include: { size: true } },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error("[PRODUCT_EDIT_GET]", error);
    return serverError("Error getting product");
  }
}


/** Upload `colorImage:<colour>` files and stamp them onto matching variants. */
async function applyColorImageUploads(formData: FormData, variants: { color?: string | null; colorImage?: string | null; colorImagePublicId?: string | null }[]) {
  for (const [key, value] of Array.from(formData.entries())) {
    if (!key.startsWith("colorImage:") || !(value instanceof File) || !value.name) continue;
    const colour = key.slice("colorImage:".length).trim().toLowerCase();
    assertValidImage(value);
    const buffer = Buffer.from(await value.arrayBuffer());
    const { secureUrl, publicId } = await uploadImage(buffer, "products");
    for (const v of variants) {
      if ((v.color ?? "").trim().toLowerCase() === colour) {
        v.colorImage = secureUrl;
        v.colorImagePublicId = publicId;
      }
    }
  }
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    const formData = await req.formData();

    const rawJson = formData.get("requestData");
    if (typeof rawJson !== "string") return badRequest("Missing product data");
    let json: unknown;
    try {
      json = JSON.parse(rawJson);
    } catch {
      return badRequest("Invalid product data");
    }

    const parsed = productUpdateSchema.safeParse(json);
    if (!parsed.success) return fromZod(parsed.error);
    const { removeImagePublicIds = [], removeImageUrls = [], ...update } = parsed.data;

    const current = await db.product.findUnique({
      where: { id },
      select: { imageURLs: true, imagePublicIds: true },
    });
    if (!current) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    // Keep existing images except those explicitly removed (matched by public_id).
    const removeSet = new Set(removeImagePublicIds);
    const removeUrlSet = new Set(removeImageUrls);
    const keptURLs: string[] = [];
    const keptPublicIds: string[] = [];
    (current.imageURLs ?? []).forEach((url, i) => {
      const pid = current.imagePublicIds?.[i] ?? "";
      if ((pid && removeSet.has(pid)) || removeUrlSet.has(url)) return; // drop it
      keptURLs.push(url);
      keptPublicIds.push(pid);
    });

    // Upload any newly added images.
    const files = formData.getAll("files");
    for (const file of Array.from(files)) {
      if (file instanceof File && file.name) {
        assertValidImage(file);
        const buffer = Buffer.from(await file.arrayBuffer());
        const { secureUrl, publicId } = await uploadImage(buffer, "products");
        keptURLs.push(secureUrl);
        keptPublicIds.push(publicId);
      }
    }

    if (keptURLs.length === 0) {
      return badRequest("A product must have at least one image");
    }

    if (update.variants) await applyColorImageUploads(formData, update.variants);
    const product = await updateProduct(id, update, keptURLs, keptPublicIds);

    // Best-effort cleanup of removed Cloudinary assets.
    await Promise.allSettled([
      ...removeImagePublicIds.map((pid) => deleteByPublicId(pid)),
      ...removeImageUrls.map((url) => deleteFromCloudinary(url)),
    ]);

    return ok({ product, msg: "Product updated" });
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[PRODUCT_EDIT_PUT]", error);
    return serverError("Error updating product");
  }
}
