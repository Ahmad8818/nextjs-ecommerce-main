import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";
import { uploadToCloudinary } from "@/lib/cloudinary";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const { userId } = auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const product = await db.product.findUnique({
      where: { id },
      include: { productSizes: true },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    console.error("[PRODUCT_EDIT_GET]", error);
    return NextResponse.json(
      { error: "Error getting product" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const { userId } = auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();

    const title = formData.get("name") as string;
    const price = formData.get("price") as string;
    const description = formData.get("description") as string;
    const category = formData.get("category") as string;
    const featured = formData.get("isFeatured");
    const discount = formData.get("discount") as number | null;
    const isFeaturedBoolean = featured === "on";
    const files = formData.getAll("image");

    const sizes = JSON.parse(formData.get("productSizes") as string) as {
      sizeId: string;
      name: string;
    }[];

    const convPrice = +price;

    // Determine which sizes are new (not already linked to this product)
    const existingSizes = await db.productSize.findMany({
      where: { productId: id },
      select: { id: true },
    });
    const existingSizeIds = existingSizes.map((item) => item.id);
    const newSizes = sizes.filter(
      (item: any) => item.sizeId && !existingSizeIds.includes(item.id)
    );

    let priceDiscount: number = 0;
    if (discount !== null && discount > 0) {
      const mathDiscount = (discount / 100) * +price;
      priceDiscount = +price - mathDiscount;
    }

    const updateData: {
      title: string;
      price: number;
      description: string;
      featured: boolean;
      category: string;
      finalPrice: number;
      discount?: number;
      imageURLs?: string[];
      productSizes?: {
        create: { size: { connect: { id: string } }; name: string }[];
      };
    } = {
      featured: isFeaturedBoolean,
      title,
      price: convPrice,
      description,
      category,
      finalPrice: priceDiscount,
      productSizes: {
        create: newSizes.map((size: any) => ({
          size: { connect: { id: size.sizeId } },
          name: size.name,
        })),
      },
    };

    if (discount !== null && discount > 0) {
      updateData.discount = +discount;
    }

    // Upload any new images to Cloudinary
    const newImageURLs: string[] = [];
    for (const file of Array.from(files)) {
      if (file instanceof File && file.name) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const secureUrl = await uploadToCloudinary(buffer, "products");
        newImageURLs.push(secureUrl);
      }
    }

    if (newImageURLs.length > 0) {
      updateData.imageURLs = newImageURLs;
    }

    const product = await db.product.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ product, msg: "Successful edit product" });
  } catch (error) {
    console.error("[PRODUCT_EDIT_PUT]", error);
    return NextResponse.json(
      { error: "Error updating product" },
      { status: 500 }
    );
  }
}
