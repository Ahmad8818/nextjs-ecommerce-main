import { db } from "@/lib/db";
import { ok, serverError } from "@/lib/api-response";

export async function GET(
  req: Request,
  { params }: { params: { productId: string } }
) {
  const { productId } = params;

  try {
    const sizes = await db.productSize.findMany({
      where: { productId },
      include: { size: true },
    });

    const sizeData = sizes.map((productSize) => ({
      id: productSize.sizeId,
      name: productSize.size.name,
    }));

    return ok(sizeData);
  } catch (error) {
    console.error("[SIZES_PRODUCT_GET]", error);
    return serverError("Internal Server Error");
  }
}
