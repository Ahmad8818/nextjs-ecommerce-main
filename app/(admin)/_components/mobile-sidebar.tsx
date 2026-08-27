"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useMobileSidebar } from "@/hooks/use-mobile-sidebar";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import NavItem from "./nav-item";

import React from "react";

const MobileSidebar = ({ children }: { children?: React.ReactNode }) => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.get("q");

  const [isMounted, setIsMounted] = useState(false);

  const onOpen = useMobileSidebar((state) => state.onOpen);
  const onClose = useMobileSidebar((state) => state.onClose);
  const isOpen = useMobileSidebar((state) => state.isOpen);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    onClose();
  }, [pathname, onClose, search]);

  if (!isMounted) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onOpen}
        className="md:hidden text-neutral-600 hover:text-neutral-900"
        aria-label="Open navigation menu"
      >
        <Menu className="h-5 w-5" />
      </Button>

      <Sheet open={isOpen} onOpenChange={onClose}>
        <SheetContent
          side="left"
          className="p-0 bg-white w-72 border-r border-neutral-200/80"
        >
          <SheetTitle className="sr-only">Admin navigation</SheetTitle>
          <div className="p-4 border-b border-neutral-100 flex items-center gap-2">
            <span className="text-xs font-extrabold tracking-widest text-neutral-900 uppercase">
              Admin Workspace
            </span>
          </div>
          <div className="overflow-y-auto h-[calc(100vh-60px)]">
            <NavItem onItemClick={onClose} />
            {children}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default MobileSidebar;

