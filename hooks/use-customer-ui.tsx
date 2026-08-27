import { create } from "zustand";

/**
 * Customer storefront UI state (mobile navigation + search).
 *
 * Deliberately kept SEPARATE from the admin sidebar store
 * (`hooks/use-mobile-sidebar.tsx`) so customer and admin navigation never
 * share state. Each concern is its own named boolean — there is no single
 * generic `isMenuOpen`. Opening one transient overlay closes the other so the
 * mobile nav and the search sheet are mutually exclusive.
 *
 * State ownership map:
 *   - isMobileNavOpen → components/mobile/mobile-nav.tsx
 *   - isSearchOpen    → components/mobile/mobile-search.tsx
 *   - cart            → route push to /cart (components/navbar-actions.tsx)
 *   - profile menu    → local state in components/auth/account-menu.tsx
 *   - admin sidebar   → hooks/use-mobile-sidebar.tsx (admin app only)
 */
type CustomerUiStore = {
  isMobileNavOpen: boolean;
  isSearchOpen: boolean;
  openMobileNav: () => void;
  closeMobileNav: () => void;
  openSearch: () => void;
  closeSearch: () => void;
  closeAll: () => void;
};

export const useCustomerUi = create<CustomerUiStore>((set) => ({
  isMobileNavOpen: false,
  isSearchOpen: false,
  // Opening the drawer closes search (mutual exclusion), and vice versa.
  openMobileNav: () => set({ isMobileNavOpen: true, isSearchOpen: false }),
  closeMobileNav: () => set({ isMobileNavOpen: false }),
  openSearch: () => set({ isSearchOpen: true, isMobileNavOpen: false }),
  closeSearch: () => set({ isSearchOpen: false }),
  closeAll: () => set({ isMobileNavOpen: false, isSearchOpen: false }),
}));
