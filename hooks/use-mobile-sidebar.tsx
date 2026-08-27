import { create } from "zustand";

/**
 * Admin sidebar open/close state — used ONLY by the admin app's
 * `app/(admin)/_components/mobile-sidebar.tsx`. Customer storefront UI
 * (mobile nav drawer + search) lives in a separate store: `use-customer-ui`.
 */
type MobileSidebarStore = {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
};

export const useMobileSidebar = create<MobileSidebarStore>((set) => ({
  isOpen: false,
  onOpen: () => set({ isOpen: true }),
  onClose: () => set({ isOpen: false }),
}));
