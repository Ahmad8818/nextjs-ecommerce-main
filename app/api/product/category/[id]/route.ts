import { NextResponse } from "next/server";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { productListQuerySchema } from "@/lib/validations/catalog";
import { listProducts } from "@/lib/services/product-service";

export const dynamic = "force-dynamic";

/** Public: cursor-paginated products within a single category (by name). */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = productListQuerySchema.safeParse({
      ...Object.fromEntries(searchParams.entries()),
      category: params.id,
    });
    if (!parsed.success) return fromZod(parsed.error);

    const result = await listProducts(parsed.data);
    return ok(result);
  } catch (error) {
    console.error("[PRODUCT_CATEGORY_GET]", error);
    return serverError("Error getting products");
  }
}
