"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const SortItems = () => {
  const pathName = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const selectedSort = searchParams.get("sort") ?? "";

  const handleSortChange = (value: string) => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    if (!value) {
      current.delete("sort");
    } else {
      current.set("sort", value);
    }
    const search = current.toString();
    router.replace(`${pathName}${search ? `?${search}` : ""}`);
  };

  return (
    <div className="flex items-center mb-4">
      <div className="flex-grow h-0.5 bg-neutral-800 ml-1 mr-5"></div>
      <div className="flex items-center">
        <label htmlFor="sorting" className="font-semibold text-sm">
          Sort by
        </label>
        <select
          className="ml-2 border border-neutral-800 p-1 text-sm"
          name="sorting"
          id="sorting"
          value={selectedSort}
          onChange={(e) => handleSortChange(e.target.value)}
        >
          <option value="">Relevance</option>
          <option value="latest-arrivals">Latest arrivals</option>
          <option value="price-low-to-high">Low to high</option>
          <option value="price-high-to-low">High to low</option>
        </select>
      </div>
    </div>
  );
};

export default SortItems;
