/**
 * 武将星级 / 元神升星 / 随身物品栏（每将 8 格）/ 常驻武将招募的纯规则。
 *
 * 星级：初始 1 星，基础属性 = 原版 × 20%，最高 5 星，每升 1 星 +20%
 * （5 星即 100% 原版属性）。升星消耗该武将的元神：
 *   1★ 合成 10 元神 / 1→2 需 20 / 2→3 需 50 / 3→4 需 120 / 4→5 需 250。
 * 重复抽到已有（同星或更高星）武将时按星级折算元神：
 *   1★→2 / 2★→5 / 3★→12 / 4★→25 / 5★→50。
 */

export const MAX_STAR = 5;
export const STAR_RATIO = 0.2;
export const SOUL_SYNTH_COST = 10;
/** 从 n 星升到 n+1 星需要的元神。 */
export const STAR_UP_COST: Record<number, number> = { 1: 20, 2: 50, 3: 120, 4: 250 };
/** 重复抽到 n 星武将转化成的元神。 */
export const DUP_SOUL_GAIN: Record<number, number> = { 1: 2, 2: 5, 3: 12, 4: 25, 5: 50 };

export function clampStar(star: number | undefined | null): number {
  const n = Math.round(Number(star) || 1);
  return Math.max(1, Math.min(MAX_STAR, n));
}

/** 1★=0.2、2★=0.4 … 5★=1.0。 */
export function starScale(star: number | undefined | null): number {
  return clampStar(star) * STAR_RATIO;
}

export function starText(star: number | undefined | null): string {
  const n = clampStar(star);
  return "★".repeat(n);
}

/** 1 星武将属性 = 原版 20%，每星 +20%（四舍五入，至少为 1 的技能保留原值）。 */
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