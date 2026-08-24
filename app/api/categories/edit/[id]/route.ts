import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";
import {
  uploadImage,
  assertValidImage,
  deleteByPublicId,
  deleteFromCloudinary,
} from "@/lib/cloudinary";
import { badRequest, fromZod, ok, serverError } from "@/lib/api-response";
import { categoryUpdateSchema } from "@/lib/validations/catalog";
import { slugify } from "@/lib/services/product-service";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    const category = await db.category.findUnique({ where: { id } });
    return NextResponse.json(category);
  } catch (error) {
    console.error("[CATEGORY_EDIT_GET]", error);
    return serverError("Error getting category");
  }
}

async function readBody(req: Request): Promise<{ body: unknown; file: File | null }> {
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
      };
    }
    return { body, file: file instanceof File ? file : null };
  }
  return { body: await req.json(), file: null };
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    const { body, file } = await readBody(req);
    const parsed = categoryUpdateSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);
    const { category, active, sortOrder } = parsed.data;

    const data: Record<string, unknown> = {};
    if (category !== undefined) {
      data.category = category.toLowerCase();
      data.slug = slugify(category);
    }
    if (active !== undefined) data.active = active;
    if (sortOrder !== undefined) data.sortOrder = sortOrder;

    let oldPublicId: string | null = null;
    let oldUrl: string | null = null;
    if (file && file.name) {
      assertValidImage(file);
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploaded = await uploadImage(buffer, "categories");
      data.image = uploaded.secureUrl;
      data.imagePublicId = uploaded.publicId;
      const current = await db.category.findUnique({
        where: { id },
        select: { image: true, imagePublicId: true },
      });
      oldPublicId = current?.imagePublicId ?? null;
      oldUrl = current?.image ?? null;
    }

    const categoryProduct = await db.category.update({ where: { id }, data });

    if (oldPublicId) await deleteByPublicId(oldPublicId);
    else if (oldUrl) await deleteFromCloudinary(oldUrl);

    return ok({ msg: "Category updated", categoryProduct });
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[CATEGORY_EDIT_PUT]", error);
    return serverError("Error updating category");
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    // Audit-safe delete: never orphan products/billboards that still point at
    // this category. If referenced, block with 409 and tell the admin to
    // reassign or deactivate it (categories have an `active` toggle for
    // soft-disable) instead of hard-deleting.
    const [products, billboards] = await Promise.all([
      db.product.count({ where: { categoryId: id } }),
      db.billboard.count({ where: { categoryId: id } }),
    ]);
    if (products > 0 || billboards > 0) {
      const parts: string[] = [];
      if (products > 0) parts.push(`${products} product${products === 1 ? "" : "s"}`);
      if (billboards > 0)
        parts.push(`${billboards} billboard${billboards === 1 ? "" : "s"}`);
      return NextResponse.json(
        {
          error: `This category is still used by ${parts.join(
            " and "
          )}. Reassign or remove them first, or deactivate the category instead.`,
          details: { products, billboards },
        },
        { status: 409 }
      );
    }

    await db.categorySize.deleteMany({ where: { categoryId: id } });

    const current = await db.category.findUnique({
      where: { id },
      select: { image: true, imagePublicId: true },
    });

    const task = await db.category.delete({ where: { id } });

    if (current?.imagePublicId) await deleteByPublicId(current.imagePublicId);
    else if (current?.image) await deleteFromCloudinary(current.image);

    return ok(task);
  } catch (error) {
    console.error("[CATEGORY_DELETE]", error);
    return serverError("Error deleting category");
  }
}
