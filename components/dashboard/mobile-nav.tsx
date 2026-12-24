"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, LayoutDashboard, ListChecks, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

/** 底部主导航：窄屏下高频入口直接够得着，完整分组收在按需加载的「菜单」抽屉里。 */
const TABS = [
  { href: "/dashboard", label: "看板", icon: LayoutDashboard },
  { href: "/models", label: "模型库", icon: Boxes },
  { href: "/tasks", label: "活动", icon: ListChecks },
  { href: "/wallet", label: "钱包", icon: Wallet },
];

const MobileMenu = dynamic(() => import("./mobile-menu"), {
  ssr: false,
  loading: () => (
    <span className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] text-muted-foreground">
      <span className="flex h-[18px] items-center gap-[3px]">
        <span className="h-[3px] w-[3px] rounded-full bg-current" />
        <span className="h-[3px] w-[3px] rounded-full bg-current" />
        <span className="h-[3px] w-[3px] rounded-full bg-current" />
      </span>
      菜单
    </span>
  ),
});

export function MobileNav({ userRole }: { userRole?: number }) {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex h-14 items-stretch border-t border-border bg-background/92 backdrop-blur-md md:hidden"
      aria-label="主导航"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {TABS.map((tab) => {
        const active =
          pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            prefetch={false}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] transition-colors",
              active ? "text-primary" : "text-muted-foreground",
            )}
            aria-current={active ? "page" : undefined}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.3 : 2} />
            {tab.label}
          </Link>
        );
      })}

      <MobileMenu userRole={userRole} />
    </nav>
  );
}