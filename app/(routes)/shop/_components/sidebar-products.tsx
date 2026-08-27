import { getCategories } from "@/lib/apiCalls";
import SidebarItems from "./sidebar-items";
import PriceInput from "./price-input";

/**
 * Sidebar for the shop catalog.
 */
const SidebarProducts = async () => {
  let categories: Awaited<ReturnType<typeof getCategories>> = [];
  try {
    categories = await getCategories(true);
  } catch {
    categories = [];
  }

  return (
    <div className="w-full sm:w-56 lg:w-60 sm:shrink-0 flex flex-col gap-y-5 pr-0 sm:pr-4">
      <div>
        <h3 className="font-bold text-lg text-neutral-900 mb-2.5">Category</h3>
        <SidebarItems category={categories} />
      </div>
      <PriceInput />
    </div>
  );
};

export default SidebarProducts;

