import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";
import { uploadImage, assertValidImage } from "@/lib/cloudinary";
import { badRequest, created, fromZod, ok, serverError } from "@/lib/api-response";
import { billboardCreateSchema } from "@/lib/validations/catalog";
import { listBillboards } from "@/lib/services/catalog-service";

export const dynamic = "force-dynamic";

/**
 * Billboards are hero slides: an image that links to a category. No title
 * (Phase 2 redesign). Parse either multipart (image + optional `data` JSON /
 * fields) or JSON without an image.
 */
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
      const categoryId = fd.get("categoryId");
      body = {
        categoryId: categoryId ? String(categoryId) : undefined,
        active: active === null ? undefined : active === "true" || active === "on",
        sortOrder: sortOrder ? Number(sortOrder) : undefined,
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
    const parsed = billboardCreateSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);
    const { categoryId, active, sortOrder } = parsed.data;

    if (!file || !file.name) {
      return badRequest("A billboard image is required");
    }
    assertValidImage(file);
    const buffer = Buffer.from(await file.arrayBuffer());
    const { secureUrl, publicId } = await uploadImage(buffer, "billboards");

    const billboard = await db.billboard.create({
      data: {
        imageURL: secureUrl,
        imagePublicId: publicId,
        categoryId: categoryId ?? undefined,
        active,
        sortOrder,
      },
    });

    return created({ msg: "Billboard created", billboard });
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[BILLBOARD_POST]", error);
    return serverError("Error creating billboard");
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get("active") === "true";
    const billboards = await listBillboards(activeOnly);
    return ok(billboards);
  } catch (error) {
    console.error("[BILLBOARD_GET]", error);
    return serverError("Error getting billboards");
  }
}
