import type { Metadata } from "next";
import { auth } from "@/auth";
import KongmingGame from "@/components/kongming/kongming-game";
import { getActivityCouponView, type ActivityCouponView } from "@/lib/activity/coupons";
import { getKongmingActivityConfig } from "@/lib/kongming/activity-settings";
import { sanitizeKongmingActivityConfig } from "@/lib/kongming/activity-config";

export const metadata: Metadata = {
  title: "诸葛孔明传 · 吞食天地２怀旧版",
  description: "按 Windows 桌面端全量复刻的《诸葛孔明传》，WASD 移动、J 确认、K 取消。",
};

export const dynamic = "force-dynamic";

/** 防止活动/券查询在数据库抖动时把整个页面卡在「正在展开舆图」：超时先用安全默认值把游戏送下去。 */
async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export default async function KongmingPage() {
  // 活动配置与登录态并行读取，少等一跳；超时/失败退回默认配置，保证游戏本体先出来。
  const fallbackConfig = sanitizeKongmingActivityConfig(null);
  const configPromise = getKongmingActivityConfig().catch((error) => {
    console.warn("[kongming] activity config failed, using fallback", error);
    return fallbackConfig;
  });
  const session = await auth().catch(() => null);
  const userId = session?.user?.id;
  const [config, activity] = await Promise.all([
    withTimeout(configPromise, 2500, fallbackConfig),
    userId
      ? withTimeout<ActivityCouponView | null>(
          getActivityCouponView(userId, "kongming").catch((error) => {
            console.warn("[kongming] coupon view failed", error);
            return null;
          }),
          3000,
          null,
        )
      : Promise.resolve(null),
  ]);

  return (
    <KongmingGame
      userId={userId ?? null}
      activity={activity}
      gameActivities={config.gameActivities}
      soulFragmentCost={config.soulFragmentCost}
      couponGoldOffers={config.couponGoldOffers}
      goldPerTcr={config.goldPerTcr}
      goldTcrOffers={config.goldTcrOffers}
      maxGoldPerTcrDaily={config.maxGoldPerTcrDaily}
      tcrValidDays={config.tcrValidDays}
    />
  );
}