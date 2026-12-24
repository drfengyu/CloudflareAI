"use client";

import Link from "next/link";
import { Cpu, LogOut, User as UserIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeSwitch } from "@/components/theme/theme-switch";
import { MessageBell } from "@/components/dashboard/message-bell";
import { CurrencyBar } from "@/components/dashboard/currency-bar";
import type { CurrencySnapshot } from "@/lib/activity/coupons";
import type { MessagePreview } from "@/lib/message/messages";

interface HeaderUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export function AppHeader({
  user,
  signOutAction,
  siteName = "Cloudflare AI",
  unreadCount = 0,
  claimableCount = 0,
  recentMessages = [],
  currency = null,
}: {
  user?: HeaderUser;
  signOutAction: () => void;
  siteName?: string;
  /** 站内信未读数；不传（如登录页）时不渲染铃铛。 */
  unreadCount?: number;
  /** 站内信中待领取附件数，供铃铛悬浮窗「一键领取」显示。 */
  claimableCount?: number;
  recentMessages?: MessagePreview[];
  /** 顶栏货币条数据；读取失败时传 null，让余额位置静默消失而不是拖垮布局。 */
  currency?: CurrencySnapshot | null;
}) {
  const label = user?.name || user?.email || "未登录";
  const initial = label.trim().charAt(0).toUpperCase() || "U";

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b border-border bg-background/92 px-4 backdrop-blur-md">
      <Link
        href="/dashboard"
        className="flex items-center gap-2 font-serif text-[15px] font-semibold tracking-[0.06em]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Cpu className="h-4 w-4" />
        </span>
        <span className="hidden sm:inline">{siteName}</span>
      </Link>
      <div className="ml-auto flex items-center gap-1">
        {user && currency ? <CurrencyBar snapshot={currency} /> : null}
        {user ? <MessageBell unreadCount={unreadCount} claimableCount={claimableCount} recent={recentMessages} /> : null}
        <ThemeSwitch />
      <DropdownMenu>
        <DropdownMenuTrigger className="ml-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Avatar className="h-7 w-7">
            {user?.image ? <AvatarImage src={user.image} alt={label} /> : null}
            <AvatarFallback>{initial}</AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="flex items-center gap-2 normal-case">
            <UserIcon className="h-3.5 w-3.5" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {user?.name || "用户"}
              </p>
              {user?.email && (
                <p className="truncate text-[11px] text-muted-foreground">
                  {user.email}
                </p>
              )}
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <form action={signOutAction}>
            <DropdownMenuItem
              asChild
              className="text-destructive focus:text-destructive"
            >
              <button type="submit" className="w-full">
                <LogOut className="h-4 w-4" /> 退出登录
              </button>
            </DropdownMenuItem>
          </form>
        </DropdownMenuContent>
      </DropdownMenu>
      </div>
    </header>
  );
}
