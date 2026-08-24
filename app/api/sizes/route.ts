import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const { categoryId, sizes } = await req.json();

    const category = await db.category.findUnique({
      where: { id: categoryId },
    });

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const createdSizes = await Promise.all(
      sizes.map(async (size: any) => {
        return db.size.create({
          data: { name: size },
        });
      })
    );

    const categorySizeCreateManyInput = createdSizes.map((size) => ({
      categoryId,
      sizeId: size.id,
    }));

    const createdCategorySizes = await Promise.all(
      categorySizeCreateManyInput.map(async (input) => {
        return db.categorySize.create({
          data: input,
        });
      })
    );

    return NextResponse.json({
      createdCategorySizes,
      message: "Sizes added successfully",
    });
  } catch (error) {
    console.error("[SIZES_POST]", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const sizes = await db.size.findMany();
    return NextResponse.json(sizes);
  } catch (error) {
    console.error("[SIZES_GET]", error);
    return NextResponse.json({ error: "Error getting sizes." }, { status: 500 });
  }
}
