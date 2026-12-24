import { Suspense } from "react";
import { after } from "next/server";
import { AppHeader } from "@/components/dashboard/app-header";
import { ModuleNav } from "@/components/dashboard/module-nav";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { Toaster } from "@/components/ui/sonner";
import { auth, signOut } from "@/auth";
import { db } from "@/lib/db/d1-http";
import { options } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import {
  countClaimable,
  countUnread,
  listRecentMessages,
  type MessagePreview,
} from "@/lib/message/messages";
import { getCurrencySnapshot, type CurrencySnapshot } from "@/lib/activity/coupons";
import { deliverKongmingReleaseToUser } from "@/lib/kongming/release-delivery";

/** 站点名缓存 1 小时，避免每次导航都查 option 表。 */
const getCachedSiteName = unstable_cache(
  async () => {
    const siteRows = await db
      .select({ value: options.value })
      .from(options)
      .where(eq(options.key, "siteName"))
      .limit(1);
    return siteRows[0]?.value?.trim() || "Cloudflare AI";
  },
  ["site-name"],
  { revalidate: 3600 },
);

type HeaderUser = React.ComponentProps<typeof AppHeader>["user"];

/**
 * 顶栏的未读数 / 最近站内信 / 货币条要打 7 次 D1，原先在布局里直接 await，
 * 整页首字节都要等它们。放进 Suspense 后先发一个同样高度的顶栏骨架，
 * 页面正文可以立刻开始流式输出；数据回来再把余额与铃铛补上。
 */
async function HeaderData({
  user,
  userId,
  signOutAction,
}: {
  user?: HeaderUser;
  userId?: string;
  signOutAction: () => void;
}) {
  const [unreadCount, claimableCount, recentMessages, currency, siteName] = await Promise.all([
    userId ? countUnread(userId).catch(() => 0) : 0,
    userId ? countClaimable(userId).catch(() => 0) : 0,
    userId ? listRecentMessages(userId, 5).catch(() => []) : ([] as MessagePreview[]),
    userId ? getCurrencySnapshot(userId).catch(() => null) : (null as CurrencySnapshot | null),
    // 站点名放在 Suspense 边界里取，首字节不再被这一次 D1 查询拖住。
    getCachedSiteName().catch(() => "Cloudflare AI"),
  ]);

  return (
    <AppHeader
      user={user}
      signOutAction={signOutAction}
      siteName={siteName}
      unreadCount={unreadCount}
      claimableCount={claimableCount}
      recentMessages={recentMessages}
      currency={currency}
    />
  );
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  // role 已存在 JWT 中（auth.ts 的 jwt callback 首次登录时写入），直接从 session 读取，
  // 避免每次导航都查用户表。旧 token 可能没有 role，回退到 1（普通用户）。
  const userRole = session?.user?.role ?? 1;
  const userId = session?.user?.id;

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  // 本版孔明传补偿：已登录用户访问任意控制台页面时，若还没收到这一版就补一封。
  // 放在 after() 里，不占首字节；发过之后只是一次 INSERT OR IGNORE 命中旧键，无副作用。
  if (userId) {
    after(async () => {
      await deliverKongmingReleaseToUser(userId).catch(() => undefined);
    });
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <Suspense
        fallback={
          <AppHeader
            user={session?.user}
            signOutAction={signOutAction}
            siteName="Cloudflare AI"
            unreadCount={0}
            claimableCount={0}
            recentMessages={[]}
            currency={null}
          />
        }
      >
        <HeaderData
          user={session?.user}
          userId={userId}
          signOutAction={signOutAction}
        />
      </Suspense>
      {/* 桌面端顶部模块导航取代了原来的左侧栏 */}
      <ModuleNav userRole={userRole} />
      {/* 窄屏下底部标签栏会盖住内容，给 main 留出它的高度 */}
      <main className="flex-1 overflow-y-auto pb-14 md:pb-0">{children}</main>
      <MobileNav userRole={userRole} />
      <Toaster position="top-center" richColors />
    </div>
  );
}
