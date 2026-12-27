/**
 * 护腕 / 战靴 / 佩饰 第 1 档碎片（千层塔战斗胜利概率掉落）：
 * - 千层塔战斗胜利时按 {@link TOWER_EQUIP_FRAGMENT_CHANCE} 概率掉落三部位之一的第 1 档碎片，
 *   数量随机 1–{@link TOWER_EQUIP_FRAGMENT_MAX} 个；
 * - 同一部位的碎片集满「后台配置的元神碎片合成数量」（共用 `soulFragmentCost`）枚后自动合成对应 1 档装备
 *   （布护腕 / 麻鞋 / 平安结）；背包满时碎片暂存，可到「部将 · 打造」页手动合成；
 * - 同部位 3 件 1 档装备 + 300 金可打造升级为 1 件 2 档装备（皮护腕 / 皮靴 / 铜铃），名称与效果沿用既有档位表。
 */

import { EXTRA_EQUIP_SLOTS, type ExtraEquipSlot } from "./extra-equipment";
import { sanitizeSoulFragmentCost } from "./soul-fragment";

/** 千层塔每层胜利时掉落部位 1 档碎片的概率。 */
export const TOWER_EQUIP_FRAGMENT_CHANCE = 0.35;
/** 每次掉落的碎片数量范围（含端点，随机 1–5 个）。 */
export const TOWER_EQUIP_FRAGMENT_MIN = 1;
export const TOWER_EQUIP_FRAGMENT_MAX = 5;

const EXTRA_FRAGMENT_KEY_SET = new Set(EXTRA_EQUIP_SLOTS.map((s) => s.key));

export interface TowerEquipFragmentDrop {
  key: string;
  type: number;
  /** 本次掉落数量（1–5）。 */
  count: number;
  fragmentName: string;
  /** 集满后合成的 1 档装备名。 */
  itemName: string;
}

/**
 * 千层塔战斗胜利掉落判定：先判概率，再抽部位（护腕 / 战靴 / 佩饰等概率），最后抽数量 1–5。
 * rng 依次返回 3 次；概率未命中返回 null。
 */
export function rollTowerEquipFragment(rng: () => number = Math.random): TowerEquipFragmentDrop | null {
  if (rng() >= TOWER_EQUIP_FRAGMENT_CHANCE) return null;
  const n = EXTRA_EQUIP_SLOTS.length;
  const slotIdx = Math.min(n - 1, Math.max(0, Math.floor(rng() * n)));
  const slot: ExtraEquipSlot = EXTRA_EQUIP_SLOTS[slotIdx];
  const span = TOWER_EQUIP_FRAGMENT_MAX - TOWER_EQUIP_FRAGMENT_MIN + 1;
  const count = TOWER_EQUIP_FRAGMENT_MIN + Math.min(span - 1, Math.max(0, Math.floor(rng() * span)));
  return {
    key: slot.key,
    type: slot.type,
    count,
    fragmentName: slot.fragmentName,
    itemName: slot.itemName,
  };
}

/** 归一化三个部位的碎片库存：只保留护腕 / 战靴 / 佩饰的正整数，非法键值丢弃。 */
export function normalizeEquipFragments(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!EXTRA_FRAGMENT_KEY_SET.has(key)) continue;
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n) || n <= 0) continue;
    out[key] = n;
  }
  return out;
}

export interface EquipFragmentAddResult {
  fragments: Record<string, number>;
  /** 合成后剩余碎片数（0 表示刚好全部合成）。 */
  after: number;
  /** 本次达到门槛可合成的 1 档装备件数（通常 0 或 1）。 */
  gained: number;
}

/**
 * 给指定部位增加 count 枚 1 档碎片，并按每 cost 枚折算可合成的 1 档装备件数。
 * 实际发放装备（背包满时保留碎片）由调用方根据 gained 处理。
 */
export function addEquipFragment(
  fragments: Record<string, number>,
  key: string,
  count: number,
  cost: number,
): EquipFragmentAddResult {
  const next = { ...fragments };
  const add = Math.max(0, Math.floor(Number(count) || 0));
  const need = sanitizeSoulFragmentCost(cost);
  if (!EXTRA_FRAGMENT_KEY_SET.has(key) || add <= 0) return { fragments: next, after: 0, gained: 0 };
  const before = Math.max(0, Math.floor(Number(next[key]) || 0));
  const total = before + add;
  const gained = Math.floor(total / need);
  const after = total % need;
  if (after > 0) next[key] = after;
  else delete next[key];
  return { fragments: next, after, gained };
}

/** 某部位碎片库存（正整数，缺省 0）。 */
export function equipFragmentCountOf(fragments: Record<string, number> | undefined | null, key: string): number {
  return Math.max(0, Math.floor(Number(fragments?.[key]) || 0));
}

/** 碎片按当前门槛可合成的 1 档装备件数（背包满时在「打造」页手动点合成）。 */
export function equipFragmentSynthCount(fragments: Record<string, number> | undefined | null, key: string, cost: number): number {
  const n = equipFragmentCountOf(fragments, key);
  const need = sanitizeSoulFragmentCost(cost);
  return Math.floor(n / need);
}