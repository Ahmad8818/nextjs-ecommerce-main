import { fromZod, ok, serverError } from "@/lib/api-response";
import { searchQuerySchema } from "@/lib/validations/catalog";
import { searchSuggestions } from "@/lib/services/product-service";

export const dynamic = "force-dynamic";

/** Public: debounced search suggestions (products + categories), bounded. */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = searchQuerySchema.safeParse(
      Object.fromEntries(searchParams.entries())
    );
    if (!parsed.success) return fromZod(parsed.error);

    const result = await searchSuggestions(parsed.data.q, parsed.data.limit);
    return ok(result);
  } catch (error) {
    console.error("[SEARCH_GET]", error);
    return serverError("Error searching");
  }
}
