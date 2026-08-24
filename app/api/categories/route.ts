import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";
import { uploadImage, assertValidImage } from "@/lib/cloudinary";
import { badRequest, created, fromZod, ok, serverError } from "@/lib/api-response";
import { categoryCreateSchema } from "@/lib/validations/catalog";
import { slugify } from "@/lib/services/product-service";
import { listCategories } from "@/lib/services/catalog-service";

export const dynamic = "force-dynamic";

/** Parse a category payload from either multipart (with image) or JSON. */
async function readBody(
  req: Request
): Promise<{ body: unknown; file: File | null }> {
  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const fd = await req.formData();
    const file = fd.get("file");
    const dataStr = fd.get("data");
    let body: Record<string, unknown>;
    if (typeof dataStr === "string") {
      body = JSON.parse(dataStr);
    } else {
      const active = fd.get("active");
      const sortOrder = fd.get("sortOrder");
      body = {
        category: fd.get("category") ?? undefined,
        active: active === null ? undefined : active === "true" || active === "on",
        sortOrder: sortOrder ? Number(sortOrder) : undefined,
        billboard: fd.get("billboard") ?? undefined,
        billboardId: fd.get("billboardId") ?? undefined,
      };
    }
    return { body, file: file instanceof File ? file : null };
  }
  return { body: await req.json(), file: null };
}

export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const { body, file } = await readBody(req);
    const parsed = categoryCreateSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);
    const { category, active, sortOrder, billboard, billboardId } = parsed.data;

    let image: string | undefined;
    let imagePublicId: string | undefined;
    if (file && file.name) {
      assertValidImage(file);
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploaded = await uploadImage(buffer, "categories");
      image = uploaded.secureUrl;
      imagePublicId = uploaded.publicId;
    }

    const categoryProduct = await db.category.create({
      data: {
        category: category.toLowerCase(),
        slug: slugify(category),
        active,
        sortOrder,
        image,
        imagePublicId,
        billboard: billboard ?? undefined,
        billboardId: billboardId ?? undefined,
      },
    });
    return created({ msg: "Category created", categoryProduct });
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[CATEGORY_POST]", error);
    return serverError("Error creating category");
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get("active") === "true";
    const category = await listCategories(activeOnly);
    return ok(category);
  } catch (error) {
    console.error("[CATEGORY_GET]", error);
    return serverError("Error getting categories");
  }
}
