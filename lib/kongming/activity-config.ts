import { parseCnWallClock } from "@/lib/date";
import { DEFAULT_SOUL_FRAGMENT_COST, sanitizeSoulFragmentCost } from "@/lib/kongming/soul-fragment";

/**
 * 限时活动·诸葛孔明传的配置。
 *
 * 活动券按 `couponUnitCredits` 用余额兑换；进入游戏后可在活动面板把券
 * 换成存档里的「金」。金只存在浏览器存档（与桌面版单机存档一致），
 * 服务端只负责扣券，兑换比例由后台控制。
 */

export const KONGMING_ACTIVITY_CONFIG_KEY = "kongming_config";

/** 孔明传军资换 tcr 的流水类型；账本里与活动奖励分开。 */
export const KONGMING_TCR_TOPUP_TYPE = 20;

export interface KongmingCouponGoldOffer {
  /** 需要多少张当期活动券。 */
  tickets: number;
  /** 到账多少游戏内「金」。 */
  gold: number;
}

export interface KongmingGoldTcrOffer {
  /** 需要多少游戏内「金」。 */
  gold: number;
  /** 到账多少 tcr。 */
  tcr: number;
}

/** 游戏内三条限时活动各自的开停与起止时间（网页管理端配置）。 */
export type KongmingGameActivityId = "tower" | "yellowTurban" | "hanju";

export interface KongmingGameActivitySchedule {
  enabled: boolean;
  startAt: string;
  endAt: string;
}

export type KongmingGameActivities = Record<KongmingGameActivityId, KongmingGameActivitySchedule>;

export const KONGMING_GAME_ACTIVITY_META: { key: KongmingGameActivityId; label: string; hint: string }[] = [
  { key: "tower", label: "千层塔", hint: "限时试炼；开启时间内可挑战。统一赛季：每期结束按最高通关层数发档位奖励，清空本期层数，新一期从第 1 层重开。" },
  { key: "yellowTurban", label: "黄巾起义", hint: "限时真剧情线；开启时间内可进入。统一赛季：每期结束按已完成章节发档位奖励，清空本期战役进度，新一期从序幕重开。" },
  { key: "hanju", label: "半熟英雄", hint: "荆州九城舆图对局；开启时间内可开局或续玩。统一赛季：每期结束按占据城池数发档位奖励，清空本期对局，新一期重新点将开局。" },
];

export const DEFAULT_KONGMING_GAME_ACTIVITIES: KongmingGameActivities = {
  tower: { enabled: true, startAt: "2026-12-15 00:00", endAt: "2027-01-31 23:59" },
  yellowTurban: { enabled: true, startAt: "2026-12-15 00:00", endAt: "2027-01-31 23:59" },
  hanju: { enabled: true, startAt: "2026-12-15 00:00", endAt: "2027-01-31 23:59" },
};

export function sanitizeKongmingGameActivities(raw: unknown): KongmingGameActivities {
  const src = raw && typeof raw === "object" ? (raw as Partial<Record<KongmingGameActivityId, Partial<KongmingGameActivitySchedule>>>) : {};
  const out = {} as KongmingGameActivities;
  for (const id of ["tower", "yellowTurban", "hanju"] as KongmingGameActivityId[]) {
    const def = DEFAULT_KONGMING_GAME_ACTIVITIES[id];
    const it = src[id];
    out[id] = {
      enabled: it && typeof it === "object" ? it.enabled !== false : def.enabled,
      startAt: it && typeof it.startAt === "string" && it.startAt.trim() ? it.startAt.trim() : def.startAt,
      endAt: it && typeof it.endAt === "string" && it.endAt.trim() ? it.endAt.trim() : def.endAt,
    };
  }
  return out;
}

export function kongmingGameActivityWindow(
  schedule: KongmingGameActivitySchedule | null | undefined,
  now = Date.now(),
): KongmingActivityWindow {
  if (!schedule || !schedule.enabled) return { status: "disabled", startMs: null, endMs: null };
  const startMs = parseCnWallClock(schedule.startAt);
  const endMs = parseCnWallClock(schedule.endAt);
  if (startMs === null || endMs === null || endMs <= startMs) {
    return { status: "pending", startMs, endMs };
  }
  if (now < startMs) return { status: "pending", startMs, endMs };
  if (now >= endMs) return { status: "ended", startMs, endMs };
  return { status: "active", startMs, endMs };
}

export function kongmingGameActivityClosedText(status: KongmingActivityWindow["status"]): string {
  if (status === "disabled") return "活动未开启";
  if (status === "pending") return "活动尚未开始";
  if (status === "ended") return "活动已结束";
  return "";
}

export interface KongmingActivityConfig {
  enabled: boolean;
  startAt: string;
  endAt: string;
  /** 游戏内限时活动（千层塔 / 黄巾起义 / 半熟英雄）各自的开启开关与起止时间。 */
  gameActivities: KongmingGameActivities;
  /** 野外遭遇战掉落的同一武将元神碎片集满多少枚自动合成 1 个对应元神（默认 10，范围 1–999）。 */
  soulFragmentCost: number;
  /** 1 张活动券 = 多少 cr（券面单价，也用于礼包折算）。 */
  couponUnitCredits: number;
  /** 1 张活动券可换多少游戏内「金」；旧配置与第三档基准。 */
  goldPerCoupon: number;
  /** 单次最多兑换几张，防手滑输入过大。 */
  maxCouponsPerExchange: number;
  /** 券房第一栏：活动券换金，后台可配置三档。 */
  couponGoldOffers: KongmingCouponGoldOffer[];
  /** 游戏内多少「金」折 1 tcr；旧配置与第三档基准。 */
  goldPerTcr: number;
  /** 券房第二栏：金换 tcr，后台可配置三档。 */
  goldTcrOffers: KongmingGoldTcrOffer[];
  /** 每个北京自然日最多可用多少「金」换 tcr；默认 2500 金 = 25 tcr。 */
  maxGoldPerTcrDaily: number;
  /** 换到的 tcr 有效天数。 */
  tcrValidDays: number;
}

const offerTiers = [1, 5, 25] as const;

export const DEFAULT_KONGMING_ACTIVITY_CONFIG: KongmingActivityConfig = {
  // 新活动默认开启，后台可随时关停；改开始时间等于开新一轮（券按轮次隔离）。
  enabled: true,
  startAt: "2026-11-23 00:00",
  endAt: "2027-01-31 23:59",
  gameActivities: DEFAULT_KONGMING_GAME_ACTIVITIES,
  soulFragmentCost: DEFAULT_SOUL_FRAGMENT_COST,
  couponUnitCredits: 2,
  goldPerCoupon: 100,
  maxCouponsPerExchange: 200,
  couponGoldOffers: offerTiers.map((multiple) => ({
    tickets: multiple,
    gold: 100 * multiple,
  })),
  goldPerTcr: 100,
  goldTcrOffers: offerTiers.map((multiple) => ({
    gold: 100 * multiple,
    tcr: multiple,
  })),
  maxGoldPerTcrDaily: 2500,
  tcrValidDays: 30,
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

function positiveNumber(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function boundedInteger(value: unknown, fallback: number, min: number, max: number): number {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function sanitizeCouponGoldOffers(raw: unknown, fallback: KongmingCouponGoldOffer[]) {
  const source = Array.isArray(raw) ? raw : [];
  return fallback.map((item, index) => {
    const input = source[index];
    if (!input || typeof input !== "object") return item;
    const row = input as Partial<KongmingCouponGoldOffer>;
    return {
      tickets: boundedInteger(row.tickets, item.tickets, 1, 10_000),
      gold: boundedInteger(row.gold, item.gold, 1, 100_000_000),
    };
  });
}

function sanitizeGoldTcrOffers(raw: unknown, fallback: KongmingGoldTcrOffer[]) {
  const source = Array.isArray(raw) ? raw : [];
  return fallback.map((item, index) => {
    const input = source[index];
    if (!input || typeof input !== "object") return item;
    const row = input as Partial<KongmingGoldTcrOffer>;
    return {
      gold: boundedInteger(row.gold, item.gold, 1, 100_000_000),
      tcr: boundedInteger(row.tcr, item.tcr, 1, 1_000_000),
    };
  });
}

export function sanitizeKongmingActivityConfig(raw: unknown): KongmingActivityConfig {
  const d = DEFAULT_KONGMING_ACTIVITY_CONFIG;
  if (!raw || typeof raw !== "object") return d;
  const it = raw as Partial<KongmingActivityConfig>;
  const goldPerCoupon = boundedInteger(it.goldPerCoupon, d.goldPerCoupon, 1, 1_000_000);
  const goldPerTcr = boundedInteger(it.goldPerTcr, d.goldPerTcr, 1, 1_000_000);
  return {
    enabled: it.enabled === true,
    startAt: typeof it.startAt === "string" ? it.startAt.trim() : "",
    endAt: typeof it.endAt === "string" ? it.endAt.trim() : "",
    gameActivities: sanitizeKongmingGameActivities(it.gameActivities),
    soulFragmentCost: sanitizeSoulFragmentCost(it.soulFragmentCost),
    couponUnitCredits: Math.min(
      1_000_000,
      round2(positiveNumber(it.couponUnitCredits, d.couponUnitCredits)),
    ),
    goldPerCoupon,
    maxCouponsPerExchange: boundedInteger(
      it.maxCouponsPerExchange,
      d.maxCouponsPerExchange,
      1,
      10_000,
    ),
    couponGoldOffers: sanitizeCouponGoldOffers(
      it.couponGoldOffers,
      offerTiers.map((multiple) => ({ tickets: multiple, gold: goldPerCoupon * multiple })),
    ),
    goldPerTcr,
    goldTcrOffers: sanitizeGoldTcrOffers(
      it.goldTcrOffers,
      offerTiers.map((multiple) => ({ gold: goldPerTcr * multiple, tcr: multiple })),
    ),
    maxGoldPerTcrDaily: boundedInteger(
      it.maxGoldPerTcrDaily,
      d.maxGoldPerTcrDaily,
      0,
      100_000_000,
    ),
    tcrValidDays: boundedInteger(it.tcrValidDays, d.tcrValidDays, 1, 3650),
  };
}

export interface KongmingActivityWindow {
  status: "disabled" | "pending" | "active" | "ended";
  startMs: number | null;
  endMs: number | null;
}

export function kongmingActivityWindow(
  config: KongmingActivityConfig,
  now = Date.now(),
): KongmingActivityWindow {
  if (!config.enabled) return { status: "disabled", startMs: null, endMs: null };
  const startMs = parseCnWallClock(config.startAt);
  const endMs = parseCnWallClock(config.endAt);
  if (startMs === null || endMs === null || endMs <= startMs) {
    return { status: "pending", startMs, endMs };
  }
  if (now < startMs) return { status: "pending", startMs, endMs };
  if (now >= endMs) return { status: "ended", startMs, endMs };
  return { status: "active", startMs, endMs };
}

export function kongmingActivityKey(config: KongmingActivityConfig): string | null {
  if (!config.enabled || !config.startAt.trim()) return null;
  return config.startAt.trim();
}
