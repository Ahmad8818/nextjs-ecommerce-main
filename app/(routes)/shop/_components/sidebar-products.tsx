import { getCategories } from "@/lib/apiCalls";
import SidebarItems from "./sidebar-items";
import PriceInput from "./price-input";

/**
 * Sidebar for the shop. Fetches only the (bounded) active category list — it no
 * longer loads the full catalog to derive a price range (Performance Rules).
 * Price filtering is URL-driven via minPrice/maxPrice.
 */
const SidebarProducts = async () => {
  let categories: Awaited<ReturnType<typeof getCategories>> = [];
  try {
    categories = await getCategories(true);
  } catch {
    categories = [];
  }

  return (
    <div className="w-1/6 max-sm:w-full p-4 flex flex-col gap-y-1">
      <p className="font-semibold mt-1">Category</p>
      <SidebarItems category={categories} />
      <PriceInput />
    </div>
  );
};

export default SidebarProducts;
