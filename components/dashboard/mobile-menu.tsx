"use client";

import { useState } from "react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { SidebarNav } from "./sidebar";

/**
 * 窄屏「菜单」抽屉单独成块并按需加载：收起时不需要把 Radix Dialog 与全量导航图标
 * 放进每个页面的首屏 JS；点开菜单时再下载。
 */
export default function MobileMenu({
  userRole,
}: {
  userRole?: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] text-muted-foreground transition-colors",
            open && "text-primary",
          )}
        >
          <span className="flex h-[18px] items-center gap-[3px]">
            <span className="h-[3px] w-[3px] rounded-full bg-current" />
            <span className="h-[3px] w-[3px] rounded-full bg-current" />
            <span className="h-[3px] w-[3px] rounded-full bg-current" />
          </span>
          菜单
        </button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="flex w-64 flex-col gap-0 border-r-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
      >
        <SheetTitle className="sr-only">导航菜单</SheetTitle>
        <SidebarNav userRole={userRole} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}