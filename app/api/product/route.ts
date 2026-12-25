import { NextResponse } from "next/server";
import { requireAdmin, getCurrentUser, isAdmin } from "@/lib/authz";
import { uploadImage, assertValidImage } from "@/lib/cloudinary";
import { ok, created, badRequest, fromZod, serverError } from "@/lib/api-response";
import { productCreateSchema, productListQuerySchema } from "@/lib/validations/catalog";
import { listProducts, createProduct } from "@/lib/services/product-service";

// Reads query params (cursor/filters) on every request.
export const dynamic = "force-dynamic";

/** Public catalog listing: cursor-paginated, filtered, server-priced. */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = productListQuerySchema.safeParse(
      Object.fromEntries(searchParams.entries())
    );
    if (!parsed.success) return fromZod(parsed.error);

    // Admin listing (`?scope=admin`) may include inactive products so they can
    // be managed/re-activated. Gated server-side — never trust the param alone.
    let includeInactive = false;
    if (searchParams.get("scope") === "admin") {
      const user = await getCurrentUser();
      includeInactive = !!user && isAdmin(user);
    }

    const result = await listProducts(parsed.data, { includeInactive });
    return ok(result);
  } catch (error) {
    console.error("[PRODUCT_GET]", error);
    return serverError("Error getting products");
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

/** Admin: create a product (+ optional variants) with Cloudinary images. */
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const formData = await req.formData();
    const files = formData.getAll("files");

    // Upload images first (store BOTH secure URL and public_id — Cloudinary Rules).
    const imageURLs: string[] = [];
    const imagePublicIds: string[] = [];
    for (const file of Array.from(files)) {
      if (file instanceof File && file.name) {
        assertValidImage(file);
        const buffer = Buffer.from(await file.arrayBuffer());
        const { secureUrl, publicId } = await uploadImage(buffer, "products");
        imageURLs.push(secureUrl);
        imagePublicIds.push(publicId);
      }
    }
    if (imageURLs.length === 0) {
      return badRequest("At least one product image is required");
    }

    const rawJson = formData.get("requestData");
    if (typeof rawJson !== "string") return badRequest("Missing product data");
    let json: unknown;
    try {
      json = JSON.parse(rawJson);
    } catch {
      return badRequest("Invalid product data");
    }

    const parsed = productCreateSchema.safeParse(json);
    if (!parsed.success) return fromZod(parsed.error);

    await applyColorImageUploads(formData, parsed.data.variants);
    const product = await createProduct(parsed.data, { imageURLs, imagePublicIds });
    return created({ msg: "Product created", product });
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[PRODUCT_POST]", error);
    return serverError("Error creating product");
  }
}
