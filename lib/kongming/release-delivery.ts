import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath, unstable_cache } from "next/cache";
import { db, batchRows, d1Run } from "@/lib/db/d1-http";
import { messages, options, rewardClaims, users } from "@/lib/db/schema";
import { formatCnWallClock } from "@/lib/date";
import {
  KONGMING_ACTIVITY_CONFIG_KEY,
  KONGMING_TCR_TOPUP_TYPE,
  kongmingActivityKey,
  sanitizeKongmingActivityConfig,
} from "@/lib/kongming/activity-config";
import {
  KONGMING_RELEASE,
  KONGMING_RELEASE_COMPENSATION_TICKETS,
} from "@/lib/announcements/kongming-release";
import { couponNameFor } from "@/lib/activity/coupons";
import { sendMessage, type Attachment } from "@/lib/message/messages";
import { reserveRewardClaim, attachRewardMessage } from "@/lib/rewards/claims";
import { ANNOUNCEMENT_MAX, type AnnouncementInput } from "@/lib/settings/dashboard-info";

/**
 * 本版孔明传更新补偿。
 *
 * 一版只发一次：发放记录的唯一键是 `(userId, "activity", kongming-release-<version>)`，
 * 版本号一升，键就变了，于是新版本对所有人重新发一封；同版本无论自动补发多少次都命中旧键。
 *
 * 触发点有两处：
 * 1. 任意已登录用户进入控制台（`app/(dashboard)/layout.tsx` 的 `after()`）—— 只给自己补；
 * 2. 每天定时任务 `/api/cron/kongming-release` —— 给还缺这封的账号批量补齐。
 * 后台「发布本版公告与补偿」按钮仍保留，走同一条全量路径，用于立即重发/补齐。
 */

export const KONGMING_RELEASE_ACTIVITY_KIND = "activity" as const;

export function kongmingReleaseTierKey(version: string = KONGMING_RELEASE.version): string {
  return `kongming-release-${version}`;
}

export interface KongmingReleaseContext {
  activityKey: string;
  couponName: string;
  unitCredits: number;
  validDays: number;
  tickets: number;
  credits: number;
}

/** 活动没开、开始时间无效时返回 null —— 此时不发券，等后台开启后自动补。 */
async function loadReleaseContext(): Promise<KongmingReleaseContext | null> {
  const configRow = await db
    .select({ value: options.value })
    .from(options)
    .where(eq(options.key, KONGMING_ACTIVITY_CONFIG_KEY))
    .limit(1);
  let rawConfig: unknown = null;
  try {
    rawConfig = configRow[0]?.value ? JSON.parse(configRow[0].value) : null;
  } catch {
    rawConfig = null;
  }
  const config = sanitizeKongmingActivityConfig(rawConfig);
  const activityKey = kongmingActivityKey(config);
  if (!activityKey) return null;

  const tickets = KONGMING_RELEASE_COMPENSATION_TICKETS;
  return {
    activityKey,
    couponName: couponNameFor("kongming", activityKey),
    unitCredits: config.couponUnitCredits,
    validDays: config.tcrValidDays,
    tickets,
    credits: Math.round(tickets * config.couponUnitCredits * 100) / 100,
  };
}

/** 登录补发用：活动配置 60 秒缓存一次，避免每次导航都打 D1。 */
const loadReleaseContextCached = unstable_cache(
  async () => loadReleaseContext(),
  ["kongming-release-context-v1"],
  { revalidate: 60 },
);

function releaseItemsBody(): string {
  return KONGMING_RELEASE.items.map((item, index) => `${index + 1}. ${item}`).join("\n");
}

function releaseMessageTitle(): string {
  return `诸葛孔明传 v${KONGMING_RELEASE.version} 更新补偿`;
}

function releaseMessageBody(ctx: KongmingReleaseContext): string {
  return `将军：\n\n本版更新 ${KONGMING_RELEASE.items.length} 条，按条数发放 ${ctx.tickets} 张当期${ctx.couponName}（${ctx.credits} cr 等值）。\n\n${releaseItemsBody()}\n\n请在站内信领取，领取后进入当期活动轮次，可在游戏券房兑换金或继续兑换商品。`;
}

function couponAttachment(ctx: KongmingReleaseContext, rewardClaimId: string): Attachment {
  return {
    kind: "coupon",
    activityKind: "kongming",
    activityKey: ctx.activityKey,
    couponName: ctx.couponName,
    unitCredits: ctx.unitCredits,
    tickets: ctx.tickets,
    credits: ctx.credits,
    rewardClaimId,
  };
}

async function upsertOption(key: string, value: string) {
  const existing = await db
    .select({ key: options.key })
    .from(options)
    .where(eq(options.key, key))
    .limit(1);
  if (existing[0]) {
    await db.update(options).set({ value }).where(eq(options.key, key));
  } else {
    await db.insert(options).values({ key, value });
  }
}

/** 系统公告按版本标题去重；返回是否新写了一条。 */
async function announceRelease(ctx: KongmingReleaseContext): Promise<boolean> {
  const announcementRow = await db
    .select({ value: options.value })
    .from(options)
    .where(eq(options.key, "dashboard_announcements"))
    .limit(1);
  let announcements: unknown[] = [];
  try {
    const parsed = announcementRow[0]?.value ? JSON.parse(announcementRow[0].value) : [];
    if (Array.isArray(parsed)) announcements = parsed;
  } catch {
    announcements = [];
  }
  const alreadyAnnounced = announcements.some((item) => {
    if (!item || typeof item !== "object") return false;
    const title = (item as Partial<AnnouncementInput>).title;
    return typeof title === "string" && title.includes(KONGMING_RELEASE.version);
  });
  if (alreadyAnnounced) return false;

  const entry: AnnouncementInput = {
    title: KONGMING_RELEASE.title,
    content: `${releaseItemsBody()}\n\n补偿：每位将军 ${ctx.tickets} 张当期${ctx.couponName}（按本公告 ${KONGMING_RELEASE.items.length} 条更新发放）。`,
    type: "info",
    date: formatCnWallClock(Date.now()),
  };
  const next = [entry, ...announcements].slice(0, ANNOUNCEMENT_MAX);
  await upsertOption("dashboard_announcements", JSON.stringify(next));
  revalidatePath("/dashboard");
  revalidatePath("/admin/settings");
  return true;
}

export type KongmingReleaseDeliveryResult = "sent" | "already" | "inactive";

/**
 * 给单个用户补发本版补偿（幂等）。
 * 登录用户每次进控制台只多两次 D1 查询：读活动配置 + `INSERT OR IGNORE` 占坑。
 */
export async function deliverKongmingReleaseToUser(
  userId: string,
): Promise<KongmingReleaseDeliveryResult> {
  const ctx = await loadReleaseContextCached();
  if (!ctx) return "inactive";

  const claim = await reserveRewardClaim({
    userId,
    activityKind: KONGMING_RELEASE_ACTIVITY_KIND,
    tierKey: kongmingReleaseTierKey(),
    rewardCredits: ctx.credits,
    validDays: ctx.validDays,
    topupType: KONGMING_TCR_TOPUP_TYPE,
    rewardKind: "coupon",
    rewardLabel: `诸葛孔明传 v${KONGMING_RELEASE.version} 更新补偿`,
  });
  if (!claim.fresh) return "already";

  const messageId = await sendMessage({
    userId,
    kind: "reward",
    title: releaseMessageTitle(),
    body: releaseMessageBody(ctx),
    attachment: couponAttachment(ctx, claim.id),
  });
  await attachRewardMessage(claim.id, messageId);
  return "sent";
}

export interface KongmingReleaseDeliverySummary {
  version: string;
  tickets: number;
  credits: number;
  announced: boolean;
  sent: number;
  totalUsers: number;
}

/**
 * 全量发放：写公告 + 给所有缺这封信的账号补发。
 *
 * 先按 `tierKey` 一次捞出已发过的 userId，只处理缺口；发放记录与站内信都按
 * D1 的 100 个绑定参数上限分片批量插入，几百个账号也不会逐封打 HTTP。
 */
export async function deliverKongmingReleaseToAll(): Promise<KongmingReleaseDeliverySummary> {
  const ctx = await loadReleaseContext();
  if (!ctx) throw new Error("孔明传活动未开启或开始时间无效，无法发放活动券补偿");

  const announced = await announceRelease(ctx);
  const tierKey = kongmingReleaseTierKey();
  const rewardLabel = `诸葛孔明传 v${KONGMING_RELEASE.version} 更新补偿`;
  const title = releaseMessageTitle();
  const body = releaseMessageBody(ctx);

  const allUsers = await db.select({ id: users.id }).from(users);
  const issued = await db
    .select({
      id: rewardClaims.id,
      userId: rewardClaims.userId,
      messageId: rewardClaims.messageId,
    })
    .from(rewardClaims)
    .where(
      and(
        eq(rewardClaims.activityKind, KONGMING_RELEASE_ACTIVITY_KIND),
        eq(rewardClaims.tierKey, tierKey),
      ),
    );
  const claimByUser = new Map(issued.map((row) => [row.userId, row]));

  // 三种账号：已发信（跳过）、有发放记录但信没落（补信）、完全没发（占位 + 发信）。
  // 先把「占位」的补出来，再统一发信，最后把 messageId 回写到发放记录。
  const needClaim = allUsers.filter((user) => !claimByUser.has(user.id));
  for (const chunk of batchRows(needClaim, 10)) {
    const userIds = chunk.map((user) => user.id);
    await db
      .insert(rewardClaims)
      .values(
        chunk.map((user) => ({
          id: crypto.randomUUID(),
          userId: user.id,
          activityKind: KONGMING_RELEASE_ACTIVITY_KIND,
          tierKey,
          rewardCredits: ctx.credits,
          validDays: ctx.validDays,
          topupType: KONGMING_TCR_TOPUP_TYPE,
          rewardKind: "coupon" as const,
          rewardLabel,
          createdAt: new Date(),
        })),
      )
      .onConflictDoNothing();

    // 并发下被别的实例抢先占坑的行会被忽略，回查拿真实 id，避免附件指向不存在的发放记录。
    const saved = await db
      .select({
        id: rewardClaims.id,
        userId: rewardClaims.userId,
        messageId: rewardClaims.messageId,
      })
      .from(rewardClaims)
      .where(
        and(
          eq(rewardClaims.activityKind, KONGMING_RELEASE_ACTIVITY_KIND),
          eq(rewardClaims.tierKey, tierKey),
          inArray(rewardClaims.userId, userIds),
        ),
      );
    for (const row of saved) {
      if (row.messageId) continue;
      claimByUser.set(row.userId, row);
    }
  }

  let sent = 0;
  const waiting = allUsers.filter((user) => {
    const claim = claimByUser.get(user.id);
    return claim && !claim.messageId;
  });

  for (const chunk of batchRows(waiting, 10)) {
    const rows = chunk
      .map((user) => ({ user, claim: claimByUser.get(user.id) }))
      .filter((entry): entry is { user: { id: string }; claim: { id: string; userId: string; messageId: string | null } } => !!entry.claim)
      .map(({ user, claim }) => ({
        id: crypto.randomUUID(),
        userId: user.id,
        kind: "reward" as const,
        title,
        body,
        attachmentKind: "coupon" as const,
        attachment: JSON.stringify(couponAttachment(ctx, claim.id)),
        createdAt: new Date(),
      }));
    if (rows.length === 0) continue;

    await db.insert(messages).values(rows);
    sent += rows.length;

    // 批量回写 messageId：逐条 UPDATE 要打几百次 HTTP，改成一条 CASE。
    for (const pairs of batchRows(
      rows.map((row) => ({
        messageId: row.id,
        claimId: claimByUser.get(row.userId)!.id,
      })),
      8,
    )) {
      const cases = pairs.map(() => "WHEN ? THEN ?").join(" ");
      await d1Run(
        `UPDATE reward_claim SET messageId = CASE id ${cases} END WHERE id IN (${pairs.map(() => "?").join(",")})`,
        [...pairs.flatMap((pair) => [pair.claimId, pair.messageId]), ...pairs.map((pair) => pair.claimId)],
      );
    }
  }

  return {
    version: KONGMING_RELEASE.version,
    tickets: ctx.tickets,
    credits: ctx.credits,
    announced,
    sent,
    totalUsers: allUsers.length,
  };
}

/**
 * cron / 自动补发用：活动没开时安静跳过（返回 null），不能把定时任务打成 500。
 * 活动开启后下一轮自然会补，不会漏发。
 */
export async function tryDeliverKongmingReleaseToAll(): Promise<KongmingReleaseDeliverySummary | null> {
  const configRow = await db
    .select({ value: options.value })
    .from(options)
    .where(eq(options.key, KONGMING_ACTIVITY_CONFIG_KEY))
    .limit(1);
  let rawConfig: unknown = null;
  try {
    rawConfig = configRow[0]?.value ? JSON.parse(configRow[0].value) : null;
  } catch {
    rawConfig = null;
  }
  if (!kongmingActivityKey(sanitizeKongmingActivityConfig(rawConfig))) return null;
  return deliverKongmingReleaseToAll();
}
