/**
 * 元神碎片（野外遭遇战概率掉落）：
 * - 野外遭遇战胜利时按 {@link WILD_SOUL_FRAGMENT_CHANCE} 概率掉落 1 枚「随机参战敌方」的元神碎片，
 *   参战敌方包含敌将与杂兵（兵士 / 山贼 / 海贼 / 黄巾贼等），同一敌将多格上阵时按格均等抽选。
 * - 同一武将集满 {@link SOUL_FRAGMENT_COST} 枚碎片自动合成 1 个该武将的元神。
 *   碎片只保留余数（0..4），不会出现「差 1 枚却永远不合」的悬空库存。
 */

/** 同一武将集满多少枚元神碎片自动合成 1 个对应元神。 */
export const SOUL_FRAGMENT_COST = 5;

/** 野外遭遇战胜利时掉落元神碎片的概率（独立于原有 8% 物品掉落）。 */
export const WILD_SOUL_FRAGMENT_CHANCE = 0.3;

/** 去掉原版战报里给同名敌将加的「第七章」等章节前缀（与游戏内 cleanEnemyGeneralName 一致）。 */
export function cleanSoulEnemyName(name: string): string {
  return String(name ?? "").replace(/^第[一二三四五六七八九十]+章/, "").trim();
}

/** 归一化碎片库存：只保留 1..4 的正整数余数，丢弃空键 / 非法值。 */
export function normalizeSoulFragments(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const sums: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const name = cleanSoulEnemyName(key);
    const n = Math.floor(Number(value));
    if (!name || !Number.isFinite(n) || n <= 0) continue;
    sums[name] = (sums[name] ?? 0) + n;
  }
  const out: Record<string, number> = {};
  for (const [name, sum] of Object.entries(sums)) {
    const left = sum % SOUL_FRAGMENT_COST;
    if (left > 0) out[name] = left;
  }
  return out;
}

/**
 * 从本场战斗实际参战的敌方名单里随机选一名（含杂兵），再按概率判定是否掉落。
 * 先判概率再抽人：rng 第一次返回 >= 概率即不掉落；否则第二次返回值决定抽中哪一格敌方。
 */
export function pickWildSoulFragment(
  enemyNames: string[],
  hasCharacter: (name: string) => boolean,
  rng: () => number = Math.random,
): string | null {
  if (rng() >= WILD_SOUL_FRAGMENT_CHANCE) return null;
  const pool = enemyNames
    .map(cleanSoulEnemyName)
    .filter((name) => name.length > 0 && hasCharacter(name));
  if (pool.length === 0) return null;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx] ?? null;
}

export interface SoulFragmentAddResult {
  fragments: Record<string, number>;
  souls: Record<string, number>;
  /** 合成后剩下的碎片余数（0 表示刚好合出元神）。 */
  after: number;
  /** 本次合出的元神个数（通常 0 或 1）。 */
  gained: number;
}

/** 给指定武将增加 count 枚元神碎片，并按每 5 枚自动合成 1 个该武将元神。 */
export function addSoulFragment(
  fragments: Record<string, number>,
  souls: Record<string, number>,
  name: string,
  count = 1,
): SoulFragmentAddResult {
  const clean = cleanSoulEnemyName(name);
  const add = Math.max(0, Math.floor(Number(count) || 0));
  if (!clean || add <= 0) return { fragments: { ...fragments }, souls: { ...souls }, after: 0, gained: 0 };
  const before = Math.max(0, Math.floor(Number(fragments[clean]) || 0));
  const total = before + add;
  const gained = Math.floor(total / SOUL_FRAGMENT_COST);
  const after = total % SOUL_FRAGMENT_COST;
  const nextFragments = { ...fragments };
  if (after > 0) nextFragments[clean] = after;
  else delete nextFragments[clean];
  const nextSouls = gained > 0
    ? { ...souls, [clean]: Math.max(0, Math.floor(Number(souls[clean]) || 0)) + gained }
    : { ...souls };
  return { fragments: nextFragments, souls: nextSouls, after, gained };
}