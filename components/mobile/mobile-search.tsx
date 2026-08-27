"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import NavbarSearch from "@/components/navbar-search";
import { useCustomerUi } from "@/hooks/use-customer-ui";

/**
 * Mobile smart-search: a search-icon trigger that expands a top sheet holding
 * the shared debounced `NavbarSearch` (autofocused). State is owned by
 * `use-customer-ui` and is mutually exclusive with the mobile nav drawer.
 * Escape / overlay-click / scroll-lock come from the Radix Sheet.
 */
const MobileSearch = () => {
  const pathname = usePathname();
  const isOpen = useCustomerUi((s) => s.isSearchOpen);
  const openSearch = useCustomerUi((s) => s.openSearch);
  const closeSearch = useCustomerUi((s) => s.closeSearch);

  // Close when a suggestion navigates away.
  useEffect(() => {
    closeSearch();
  }, [pathname, closeSearch]);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={openSearch}
        className="md:hidden text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100"
        aria-label="Search"
      >
        <Search className="h-5 w-5" />
      </Button>

      <Sheet open={isOpen} onOpenChange={(open) => (open ? openSearch() : closeSearch())}>
        <SheetContent side="top" className="bg-white p-4">
          <SheetTitle className="sr-only">Search products</SheetTitle>
          {/* pr-10 reserves room for the sheet's built-in close button */}
          <div className="pr-10">
            <NavbarSearch autoFocus />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default MobileSearch;
