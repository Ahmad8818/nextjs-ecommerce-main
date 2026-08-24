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
import { dealUpdateSchema } from "@/lib/validations/catalog";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    const deal = await db.deal.findUnique({ where: { id } });
    if (!deal) return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    return NextResponse.json(deal);
  } catch (error) {
    console.error("[DEAL_GET_BY_ID]", error);
    return serverError("Error getting deal");
  }
}

async function readBody(req: Request): Promise<{ body: unknown; file: File | null }> {
  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const fd = await req.formData();
    const file = fd.get("file");
    const dataStr = fd.get("data");
    const body = typeof dataStr === "string" ? JSON.parse(dataStr) : {};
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
    const parsed = dealUpdateSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);
    const data = parsed.data;

    const patch: Record<string, unknown> = {
      title: data.title,
      description: data.description ?? null,
      type: data.type,
      value: data.value,
      targetType: data.targetType,
      productIds: data.targetType === "PRODUCT" ? data.productIds : [],
      categoryIds: data.targetType === "CATEGORY" ? data.categoryIds : [],
      buyX: data.buyX ?? null,
      getY: data.getY ?? null,
      startAt: data.startAt,
      endAt: data.endAt,
      active: data.active,
      usageLimit: data.usageLimit ?? null,
    };

    let oldPublicId: string | null = null;
    let oldUrl: string | null = null;
    if (file && file.name) {
      assertValidImage(file);
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploaded = await uploadImage(buffer, "deals");
      patch.image = uploaded.secureUrl;
      patch.imagePublicId = uploaded.publicId;
      const current = await db.deal.findUnique({
        where: { id },
        select: { image: true, imagePublicId: true },
      });
      oldPublicId = current?.imagePublicId ?? null;
      oldUrl = current?.image ?? null;
    }

    const deal = await db.deal.update({ where: { id }, data: patch });

    if (oldPublicId) await deleteByPublicId(oldPublicId);
    else if (oldUrl) await deleteFromCloudinary(oldUrl);

    return ok({ msg: "Deal updated", deal });
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[DEAL_PUT]", error);
    return serverError("Error updating deal");
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { id } = params;
  try {
    const current = await db.deal.findUnique({
      where: { id },
      select: { image: true, imagePublicId: true },
    });

    const deal = await db.deal.delete({ where: { id } });

    if (current?.imagePublicId) await deleteByPublicId(current.imagePublicId);
    else if (current?.image) await deleteFromCloudinary(current.image);

    return ok(deal);
  } catch (error) {
    console.error("[DEAL_DELETE]", error);
    return serverError("Error deleting deal");
  }
}
