/**
 * 限时活动统一赛季结算规则：
 * - 三个限时活动（千层塔 / 黄巾起义 / 半熟英雄）每期结束（到期，或后台改开始时间开启新一期）后，
 *   按本期进度换算档位奖励，发到主存档，然后清空该期活动进度；新一期从零重开。
 * - 进度只认本期档位（例如千层塔最高通关层数、黄巾已完成章节、半熟占据城池数）。
 */

export type SeasonActivityId = "tower" | "yellowTurban" | "hanju";

export interface SeasonItemReward {
  name: string;
  count: number;
}

export interface SeasonRewardTier {
  tier: number;
  label: string;
  /** 达到该档位所需的最低进度。 */
  min: number;
  /** 面板展示的进度范围说明。 */
  rangeLabel: string;
  money: number;
  items: SeasonItemReward[];
}

export interface SeasonSettlementRecord {
  activity: SeasonActivityId;
  /** 被结算的期号（活动开始日期 YYYY-MM-DD）。 */
  season: string;
  /** 0 表示本期未达最低档位。 */
  tier: number;
  tierLabel: string;
  progressLabel: string;
  money: number;
  items: SeasonItemReward[];
  settledAt: number;
}

export type SeasonSettledMap = Partial<Record<SeasonActivityId, SeasonSettlementRecord>>;

export const SEASON_ACTIVITY_LABELS: Record<SeasonActivityId, string> = {
  tower: "千层塔",
  yellowTurban: "黄巾起义",
  hanju: "半熟英雄",
};

const TOWER_SEASON_TIERS: SeasonRewardTier[] = [
  { tier: 1, label: "初登", min: 1, rangeLabel: "1–19 层", money: 50, items: [{ name: "赤心丹", count: 1 }] },
  { tier: 2, label: "破阵", min: 20, rangeLabel: "20–39 层", money: 150, items: [{ name: "赤心丹", count: 2 }] },
  { tier: 3, label: "登高", min: 40, rangeLabel: "40–59 层", money: 300, items: [{ name: "银仙丹", count: 1 }] },
  { tier: 4, label: "临顶", min: 60, rangeLabel: "60–79 层", money: 500, items: [{ name: "银仙丹", count: 2 }] },
  { tier: 5, label: "凌霄", min: 80, rangeLabel: "80–99 层", money: 800, items: [{ name: "金仙丹", count: 1 }, { name: "招魂丹", count: 1 }] },
  { tier: 6, label: "千层塔主", min: 100, rangeLabel: "100 层", money: 1200, items: [{ name: "金仙丹", count: 2 }, { name: "招魂丹", count: 2 }] },
];

const YT_SEASON_TIERS: SeasonRewardTier[] = [
  { tier: 1, label: "初入乱世", min: 1, rangeLabel: "完成序幕", money: 80, items: [{ name: "赤心丹", count: 1 }] },
  { tier: 2, label: "涿郡扬名", min: 2, rangeLabel: "完成第一章「楼桑风云」", money: 150, items: [{ name: "赤心丹", count: 2 }] },
  { tier: 3, label: "颍川破阵", min: 3, rangeLabel: "完成第二章「颍川狼烟」", money: 250, items: [{ name: "银仙丹", count: 1 }] },
  { tier: 4, label: "阳城破法", min: 4, rangeLabel: "完成第三章「阳城妖术」", money: 400, items: [{ name: "智复丹", count: 1 }] },
  { tier: 5, label: "广宗落日", min: 5, rangeLabel: "完成第四章「广宗落日」", money: 600, items: [{ name: "金仙丹", count: 1 }, { name: "招魂丹", count: 1 }] },
  { tier: 6, label: "黄巾平定", min: 6, rangeLabel: "完成第五章「余烬与新月」", money: 900, items: [{ name: "金仙丹", count: 1 }, { name: "招魂丹", count: 2 }, { name: "银仙丹", count: 2 }] },
];

const HANJU_SEASON_TIERS: SeasonRewardTier[] = [
  { tier: 1, label: "新野立脚", min: 1, rangeLabel: "占据 1–2 城", money: 50, items: [{ name: "赤心丹", count: 1 }] },
  { tier: 2, label: "荆州一隅", min: 3, rangeLabel: "占据 3–4 城", money: 150, items: [{ name: "赤心丹", count: 2 }] },
  { tier: 3, label: "雄踞江汉", min: 5, rangeLabel: "占据 5–6 城", money: 300, items: [{ name: "银仙丹", count: 1 }] },
  { tier: 4, label: "席卷荆南", min: 7, rangeLabel: "占据 7–8 城", money: 500, items: [{ name: "银仙丹", count: 2 }, { name: "招魂丹", count: 1 }] },
  { tier: 5, label: "九城一统", min: 9, rangeLabel: "九城一统", money: 800, items: [{ name: "金仙丹", count: 1 }, { name: "招魂丹", count: 2 }] },
];

export const SEASON_TIERS: Record<SeasonActivityId, readonly SeasonRewardTier[]> = {
  tower: TOWER_SEASON_TIERS,
  yellowTurban: YT_SEASON_TIERS,
  hanju: HANJU_SEASON_TIERS,
};

function pickTier(tiers: readonly SeasonRewardTier[], progress: number): SeasonRewardTier | null {
  let hit: SeasonRewardTier | null = null;
  for (const t of tiers) if (progress >= t.min) hit = t;
  return hit;
}

export function towerSeasonTier(bestFloor: number): SeasonRewardTier | null {
  return pickTier(TOWER_SEASON_TIERS, Math.max(0, Math.floor(Number(bestFloor) || 0)));
}

const YT_CHAPTER_ORDER = ["p0", "c1", "c2", "c3", "c4", "c5"] as const;
const YT_STAGE_LABELS = [
  "完成序幕「乱世浮沉」",
  "完成第一章「楼桑风云」",
  "完成第二章「颍川狼烟」",
  "完成第三章「阳城妖术」",
  "完成第四章「广宗落日」",
  "完成第五章「余烬与新月」",
];

/** 已完成到第几阶段（0 未完成序幕，6 通关）。兼容只有 chapter / clearCount 的旧档。 */
export function ytCompletedStage(chapterRewards: readonly string[] | undefined, chapter: string | undefined, clearCount = 0): number {
  let stage = 0;
  for (const id of chapterRewards ?? []) {
    const i = YT_CHAPTER_ORDER.indexOf(id as (typeof YT_CHAPTER_ORDER)[number]);
    if (i >= 0) stage = Math.max(stage, i + 1);
  }
  if (chapter === "done" || (Number(clearCount) || 0) > 0) stage = 6;
  else if (stage === 0 && chapter) {
    const i = YT_CHAPTER_ORDER.indexOf(chapter as (typeof YT_CHAPTER_ORDER)[number]);
    if (i > 0) stage = Math.max(stage, i);
  }
  return Math.min(6, Math.max(0, stage));
}

export function ytSeasonTier(
  chapterRewards: readonly string[] | undefined,
  chapter: string | undefined,
  clearCount = 0,
): SeasonRewardTier | null {
  const stage = ytCompletedStage(chapterRewards, chapter, clearCount);
  return pickTier(YT_SEASON_TIERS, stage);
}

export function ytSeasonProgressLabel(
  chapterRewards: readonly string[] | undefined,
  chapter: string | undefined,
  clearCount = 0,
): string {
  const stage = ytCompletedStage(chapterRewards, chapter, clearCount);
  return stage <= 0 ? "未完成序幕" : YT_STAGE_LABELS[stage - 1] ?? "未完成序幕";
}

export function hanjuSeasonTier(cityCount: number, won = false): SeasonRewardTier | null {
  const n = won ? 9 : Math.max(0, Math.floor(Number(cityCount) || 0));
  return pickTier(HANJU_SEASON_TIERS, n);
}

export function hanjuSeasonProgressLabel(cityCount: number, won = false): string {
  const n = won ? 9 : Math.max(0, Math.min(9, Math.floor(Number(cityCount) || 0)));
  return won ? "九城一统" : `占据 ${n}/9 城`;
}

export function makeSeasonRecord(
  activity: SeasonActivityId,
  season: string,
  tier: SeasonRewardTier | null,
  progressLabel: string,
  settledAt = Date.now(),
): SeasonSettlementRecord {
  return {
    activity,
    season,
    tier: tier?.tier ?? 0,
    tierLabel: tier?.label ?? "未达档位",
    progressLabel,
    money: tier?.money ?? 0,
    items: tier ? tier.items.map((x) => ({ ...x })) : [],
    settledAt,
  };
}

export function seasonRewardItemsText(money: number, items: SeasonItemReward[]): string {
  const parts: string[] = [];
  if (money > 0) parts.push(`金+${money}`);
  for (const it of items) parts.push(`${it.name}×${it.count}`);
  return parts.join("、");
}

/** 面板 / 提示用的一句话奖励说明。 */
export function seasonRecordText(rec: SeasonSettlementRecord): string {
  const reward = seasonRewardItemsText(rec.money, rec.items);
  return `${SEASON_ACTIVITY_LABELS[rec.activity]} 第${rec.season}期 · ${rec.tierLabel}（${rec.progressLabel}）${reward ? `：${reward}` : "：未达奖励档位"}（进度已清空）`;
}

/** 结算时聊天气泡用的短摘要。 */
export function seasonSettlementToast(records: SeasonSettlementRecord[]): string {
  if (records.length === 0) return "";
  const parts = records.map((r) => {
    const reward = seasonRewardItemsText(r.money, r.items);
    return `${SEASON_ACTIVITY_LABELS[r.activity]}·${r.tierLabel}${reward ? `（${reward}）` : "（未达档位）"}`;
  });
  return `赛季结算：${parts.join("；")}`;
}

/** 后台 / 读档读入时校验结算记录，防止损坏数据影响正常存档。 */
export function normalizeSeasonSettled(raw: unknown): SeasonSettledMap {
  const out: SeasonSettledMap = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const src = raw as Record<string, unknown>;
  const ids: SeasonActivityId[] = ["tower", "yellowTurban", "hanju"];
  for (const activity of ids) {
    const v = src[activity];
    if (!v || typeof v !== "object" || Array.isArray(v)) continue;
    const r = v as Partial<SeasonSettlementRecord>;
    if (typeof r.season !== "string" || !r.season) continue;
    const items: SeasonItemReward[] = [];
    if (Array.isArray(r.items)) {
      for (const item of r.items) {
        if (!item || typeof item.name !== "string" || !item.name) continue;
        const count = Math.max(0, Math.floor(Number(item.count) || 0));
        if (count > 0) items.push({ name: item.name, count });
      }
    }
    out[activity] = {
      activity,
      season: r.season,
      tier: Math.max(0, Math.floor(Number(r.tier) || 0)),
      tierLabel: typeof r.tierLabel === "string" && r.tierLabel ? r.tierLabel : "未达档位",
      progressLabel: typeof r.progressLabel === "string" ? r.progressLabel : "",
      money: Math.max(0, Math.floor(Number(r.money) || 0)),
      items,
      settledAt: Number.isFinite(Number(r.settledAt)) ? Number(r.settledAt) : 0,
    };
  }
  return out;
}