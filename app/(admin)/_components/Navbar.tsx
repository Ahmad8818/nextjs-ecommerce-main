import Logo from "@/components/Logo";
import React from "react";
import CreateButton from "./create-button";
import MobileSidebar from "./mobile-sidebar";
import AccountMenu from "@/components/auth/account-menu";
import NotificationBell from "./notification-bell";

const Navbar = () => {
  return (
    <header className="fixed top-0 left-0 right-0 z-40 h-14 bg-white/90 backdrop-blur-md border-b border-neutral-200/80 flex items-center justify-between px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <MobileSidebar />
        <Logo />
        <span className="hidden sm:inline-block h-4 w-[1px] bg-neutral-200" />
        <span className="hidden sm:inline-block text-xs font-bold uppercase tracking-widest text-neutral-500">
          Admin Portal
        </span>
      </div>

      <div className="flex items-center gap-3">
        <CreateButton />
        <NotificationBell />
        <AccountMenu />
      </div>
    </header>
  );
};

export default Navbar;

