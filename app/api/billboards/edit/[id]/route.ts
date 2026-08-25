import { db } from "@/lib/db";
import {
  uploadImage,
  assertValidImage,
  deleteByPublicId,
  deleteFromCloudinary,
} from "@/lib/cloudinary";
import { requireAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";
import { badRequest, fromZod, ok, serverError } from "@/lib/api-response";
import { billboardUpdateSchema } from "@/lib/validations/catalog";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    const billboard = await db.billboard.findUnique({ where: { id } });
    if (!billboard) {
      return NextResponse.json({ error: "Billboard not found" }, { status: 404 });
    }
    return NextResponse.json(billboard);
  } catch (error) {
    console.error("[BILLBOARD_GET_BY_ID]", error);
    return serverError("Error getting billboard");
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

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    const { body, file } = await readBody(req);
    const parsed = billboardUpdateSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);
    const { categoryId, active, sortOrder } = parsed.data;

    const data: Record<string, unknown> = {};
    if (categoryId !== undefined) data.categoryId = categoryId ?? null;
    if (active !== undefined) data.active = active;
    if (sortOrder !== undefined) data.sortOrder = sortOrder;

    let old: { imageURL: string; imagePublicId: string | null } | null = null;
    if (file && file instanceof File && file.name) {
      assertValidImage(file);
      const buffer = Buffer.from(await file.arrayBuffer());
      const { secureUrl, publicId } = await uploadImage(buffer, "billboards");
      data.imageURL = secureUrl;
      data.imagePublicId = publicId;

      const current = await db.billboard.findUnique({
        where: { id },
        select: { imageURL: true, imagePublicId: true },
      });
      if (current) old = current;
    }

    const billboard = await db.billboard.update({ where: { id }, data });

    if (old) {
      if (old.imagePublicId) await deleteByPublicId(old.imagePublicId);
      else if (old.imageURL) await deleteFromCloudinary(old.imageURL);
    }

    return ok({ billboard, msg: "Billboard updated" });
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[BILLBOARD_EDIT_PUT]", error);
    return serverError("Error editing billboard");
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    const billboard = await db.billboard.findUnique({
      where: { id },
      select: { imageURL: true, imagePublicId: true },
    });

    await db.billboard.delete({ where: { id } });

    if (billboard?.imagePublicId) await deleteByPublicId(billboard.imagePublicId);
    else if (billboard?.imageURL) await deleteFromCloudinary(billboard.imageURL);

    return ok({ message: "Billboard deleted successfully" });
  } catch (error) {
    console.error("[BILLBOARD_DELETE]", error);
    return serverError("Error deleting billboard");
  }
}
