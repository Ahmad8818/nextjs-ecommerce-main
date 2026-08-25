import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";
import { fromZod, notFound, ok, serverError } from "@/lib/api-response";
import { sizeCreateSchema } from "@/lib/validations/admin";

export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const parsed = sizeCreateSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const { categoryId, sizes } = parsed.data;

    const category = await db.category.findUnique({ where: { id: categoryId } });
    if (!category) return notFound("Category not found");

    const createdSizes = await Promise.all(
      sizes.map((name) => db.size.create({ data: { name } }))
    );

    const createdCategorySizes = await Promise.all(
      createdSizes.map((size) =>
        db.categorySize.create({ data: { categoryId, sizeId: size.id } })
      )
    );

    return ok({ createdCategorySizes, message: "Sizes added successfully" });
  } catch (error) {
    console.error("[SIZES_POST]", error);
    return serverError("Internal Server Error");
  }
}

export async function GET() {
  try {
    const sizes = await db.size.findMany();
    return ok(sizes);
  } catch (error) {
    console.error("[SIZES_GET]", error);
    return serverError("Error getting sizes.");
  }
}
