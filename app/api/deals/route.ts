import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";
import { uploadImage, assertValidImage } from "@/lib/cloudinary";
import { badRequest, created, fromZod, ok, serverError } from "@/lib/api-response";
import { dealCreateSchema } from "@/lib/validations/catalog";
import { getLiveDeals } from "@/lib/services/deal-service";

export const dynamic = "force-dynamic";

/** Parse a deal payload from multipart (with optional image) or JSON. */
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

/**
 * GET /api/deals            → live deals (public storefront)
 * GET /api/deals?all=true   → every deal (admin only)
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    if (searchParams.get("all") === "true") {
      const gate = await requireAdmin();
      if (gate instanceof NextResponse) return gate;
      const deals = await db.deal.findMany({ orderBy: { createdAt: "desc" } });
      return ok(deals);
    }
    const deals = await getLiveDeals();
    return ok(deals);
  } catch (error) {
    console.error("[DEALS_GET]", error);
    return serverError("Error getting deals");
  }
}

export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const { body, file } = await readBody(req);
    const parsed = dealCreateSchema.safeParse(body);
    if (!parsed.success) return fromZod(parsed.error);
    const data = parsed.data;

    let image: string | undefined;
    let imagePublicId: string | undefined;
    if (file && file.name) {
      assertValidImage(file);
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploaded = await uploadImage(buffer, "deals");
      image = uploaded.secureUrl;
      imagePublicId = uploaded.publicId;
    }

    const deal = await db.deal.create({
      data: {
        title: data.title,
        description: data.description ?? undefined,
        image,
        imagePublicId,
        type: data.type,
        value: data.value,
        targetType: data.targetType,
        productIds: data.targetType === "PRODUCT" ? data.productIds : [],
        categoryIds: data.targetType === "CATEGORY" ? data.categoryIds : [],
        buyX: data.buyX ?? undefined,
        getY: data.getY ?? undefined,
        startAt: data.startAt,
        endAt: data.endAt,
        active: data.active,
        usageLimit: data.usageLimit ?? undefined,
      },
    });

    return created({ msg: "Deal created", deal });
  } catch (error) {
    if (error instanceof Error && /image/i.test(error.message)) {
      return badRequest(error.message);
    }
    console.error("[DEALS_POST]", error);
    return serverError("Error creating deal");
  }
}
