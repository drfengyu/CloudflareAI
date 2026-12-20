/**
 * 武将星级 / 元神升星 / 随身物品栏（每将 8 格）/ 常驻武将招募的纯规则。
 *
 * 星级：初始 1 星，基础属性 = 原版 × 50%，最高 5 星，每升 1 星在当前基础上 ×1.1
 * （1★ 50% → 2★ 55% → 3★ 60.5% → 4★ 66.55% → 5★ 73.205% 原版属性）。
 * 敌我武将都按同一公式折算（我方剧情武将 1–5★；敌方每次战斗随机 1–10★，属性上限不截断）。
 * 升星消耗该武将的元神：
 *   1★ 合成 10 元神 / 1→2 需 20 / 2→3 需 50 / 3→4 需 120 / 4→5 需 250。
 * 重复抽到已有（同星或更高星）武将时按星级折算元神：
 *   1★→2 / 2★→5 / 3★→12 / 4★→25 / 5★→50。
 */

/** 我方武将星级上限（1–5★）。 */
export const MAX_STAR = 5;
/** 敌方部将星级上限（1–10★）：只用于敌方随机星级与属性折算，不截断到 5。 */
export const ENEMY_MAX_STAR = 10;
/** 1 星基础属性倍率：原版 × 50%。 */
export const STAR_RATIO = 0.5;
/** 每升 1 星，"当前基础属性"再乘的倍率（+10%）。 */
export const STAR_GROWTH = 1.1;
/** 敌我兵力整体倍率（原版基础上 ×10）。 */
export const HP_MULT = 10;
export const SOUL_SYNTH_COST = 10;
/** 从 n 星升到 n+1 星需要的元神。 */
export const STAR_UP_COST: Record<number, number> = { 1: 20, 2: 50, 3: 120, 4: 250 };
/** 重复抽到 n 星武将转化成的元神。 */
export const DUP_SOUL_GAIN: Record<number, number> = { 1: 2, 2: 5, 3: 12, 4: 25, 5: 50 };
/** 城镇商店出售随身物品时按原价折算的比例（30%）。 */
export const SHOP_SELL_RATIO = 0.3;
/** 野外遭遇战胜利掉落物品 / 道具的概率（8%）。 */
export const WILD_DROP_CHANCE = 0.08;

/** 我方武将星级夹在 1–5★。 */
export function clampStar(star: number | undefined | null): number {
  const n = Math.round(Number(star) || 1);
  return Math.max(1, Math.min(MAX_STAR, n));
}

/** 敌方武将星级夹在 1–10★。 */
export function clampEnemyStar(star: number | undefined | null): number {
  const n = Math.round(Number(star) || 1);
  return Math.max(1, Math.min(ENEMY_MAX_STAR, n));
}

/**
 * 1★=0.5、2★=0.55、3★=0.605…（每星在当前基础上 +10%）。
 * 只夹下界 1★，不夹上界：敌方 6–10★ 继续按同一公式累乘（10★≈117.9%）。
 */
export function starScale(star: number | undefined | null): number {
  const n = Math.max(1, Math.round(Number(star) || 1));
  return STAR_RATIO * Math.pow(STAR_GROWTH, n - 1);
}

/** 1–5★ 显示对应个数的 ★；超过 5★（敌方 6–10★）显示为「N★」，避免血条上排十颗星溢出。 */
export function starText(star: number | undefined | null): string {
  const n = Math.max(1, Math.round(Number(star) || 1));
  return n <= MAX_STAR ? "★".repeat(n) : `${n}★`;
}

/** 按星级折算基础属性：1★ = 原版 50%，每升 1 星在当前基础上 +10%（四舍五入）。 */
export function scaleByStar(value: number, star: number | undefined | null): number {
  return Math.round(value * starScale(star));
}

/** 常驻招募：单抽 / 十连消耗的金（游戏内货币）。 */
export const GACHA_SINGLE_COST = 100;
export const GACHA_TEN_COST = 900;
/** 抽到武将 / 元神 的比例。 */
export const GACHA_CHARACTER_RATE = 0.7;
/** 抽到武将时各星级权重（1★～5★）。 */
export const GACHA_STAR_WEIGHTS: [number, number][] = [
  [1, 40],
  [2, 30],
  [3, 20],
  [4, 8],
  [5, 2],
];

/** 常驻池不放的稀有 / 剧情 / 杂兵，只留常规敌我武将。 */
export const GACHA_EXCLUDED = new Set<string>([
  "刘备", "关羽", "张飞", "赵云", "诸葛亮", "庞统", "姜维",
  "曹操", "孙权", "周瑜", "吕布", "董卓", "貂蝉", "司马懿",
  "夫人", "神秘将军", "兵士", "山贼", "海贼", "盗贼", "蛇", "大蛇",
  "吕虔2", "文聘2",
]);

export function gachaStarWeights(): { star: number; weight: number }[] {
  return GACHA_STAR_WEIGHTS.map(([star, weight]) => ({ star, weight }));
}

/* ------------------------------ 随身物品栏 ------------------------------ */

export interface BagSlot {
  name: string;
  count: number;
}

export const BAG_SIZE = 8;

/** 每个武将单独 8 格，同一物品累计在同一个格子里。 */
export function addToBag(bag: BagSlot[] | undefined, name: string, count: number): { bag: BagSlot[]; left: number } {
  const next = (bag ?? []).map((s) => ({ ...s }));
  if (count <= 0) return { bag: next, left: 0 };
  const same = next.find((s) => s.name === name && s.count > 0);
  if (same) {
    same.count += count;
    return { bag: next, left: 0 };
  }
  if (next.length < BAG_SIZE) {
    next.push({ name, count });
    return { bag: next, left: 0 };
  }
  return { bag: next, left: count };
}

export function countInBag(bag: BagSlot[] | undefined, name: string): number {
  return (bag ?? []).reduce((sum, s) => (s.name === name ? sum + s.count : sum), 0);
}

export function removeFromBag(bag: BagSlot[] | undefined, name: string, count: number): { bag: BagSlot[]; taken: number } {
  let left = count;
  let taken = 0;
  const next: BagSlot[] = [];
  for (const s of bag ?? []) {
    if (s.name === name && left > 0) {
      const use = Math.min(s.count, left);
      left -= use;
      taken += use;
      if (s.count - use > 0) next.push({ name: s.name, count: s.count - use });
    } else if (s.count > 0) {
      next.push({ ...s });
    }
  }
  return { bag: next, taken };
}

/** 背包里是否有空位（已有同物品可叠加也算有空位）。 */
export function bagHasRoom(bag: BagSlot[] | undefined, name: string): boolean {
  const list = (bag ?? []).filter((s) => s.count > 0);
  return list.some((s) => s.name === name) || list.length < BAG_SIZE;
}

export function normalizeBag(bag: unknown): BagSlot[] {
  if (!Array.isArray(bag)) return [];
  const out: BagSlot[] = [];
  for (const raw of bag) {
    const name = String((raw as { name?: string })?.name ?? "").trim();
    const count = Math.floor(Number((raw as { count?: number })?.count ?? 0));
    if (!name || count <= 0) continue;
    const same = out.find((s) => s.name === name);
    if (same) same.count += count;
    else if (out.length < BAG_SIZE) out.push({ name, count });
  }
  return out;
}