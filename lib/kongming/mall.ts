/**
 * 军帐 · 商城：用当期活动券（孔明券）兑换元神 / 道具 / 装备。
 *
 * 价格按「100 金 ≈ 1 张券」折算成整数张；券的扣减必须走服务端
 * `buyKongmingMallOfferAction`（与券房兑金共用 `payWithCoupon`），客户端只拿
 * offerId 下单，不能自带价格与奖励数量。
 */

export type MallOfferKind = "soul-random" | "item" | "equipment";

import { EQUIP_TYPE_LABELS, equipSummary, EXTRA_EQUIPMENT } from "./extra-equipment";

export interface MallOffer {
  id: string;
  /** 分类标签，用于列表分组显示。 */
  category: "元神" | "道具" | "装备";
  kind: MallOfferKind;
  /** 展示名（含数量）。 */
  label: string;
  /** 道具 / 装备的物品名；随机元神不填。 */
  target?: string;
  /** 发放数量。 */
  amount: number;
  /** 需要消耗的活动券张数。 */
  tickets: number;
  desc: string;
}

export const KONGMING_MALL_OFFERS: MallOffer[] = [
  {
    id: "soul-random-3",
    category: "元神",
    kind: "soul-random",
    label: "随机武将元神 ×3",
    amount: 3,
    tickets: 1,
    desc: "随机一名常驻招募池武将的元神 3 个，集齐 10 个可合成 1★ 武将",
  },
  {
    id: "soul-random-10",
    category: "元神",
    kind: "soul-random",
    label: "随机武将元神 ×10",
    amount: 10,
    tickets: 3,
    desc: "随机一名常驻招募池武将的元神 10 个，可直接合成 1★ 武将或用于升星",
  },
  {
    id: "item-赤心丹-2",
    category: "道具",
    kind: "item",
    label: "赤心丹 ×2",
    target: "赤心丹",
    amount: 2,
    tickets: 1,
    desc: "回复单体兵力（原价 50 金 / 个）",
  },
  {
    id: "item-招魂丹-1",
    category: "道具",
    kind: "item",
    label: "招魂丹 ×1",
    target: "招魂丹",
    amount: 1,
    tickets: 1,
    desc: "复活阵亡武将并回满兵力（原价 100 金）",
  },
  {
    id: "item-铜仙丹-1",
    category: "道具",
    kind: "item",
    label: "铜仙丹 ×1",
    target: "铜仙丹",
    amount: 1,
    tickets: 1,
    desc: "回复单体兵力 500×10（原价 100 金）",
  },
  {
    id: "item-银仙丹-1",
    category: "道具",
    kind: "item",
    label: "银仙丹 ×1",
    target: "银仙丹",
    amount: 1,
    tickets: 5,
    desc: "回复单体兵力 1000×10（原价 500 金）",
  },
  {
    id: "item-金仙丹-1",
    category: "道具",
    kind: "item",
    label: "金仙丹 ×1",
    target: "金仙丹",
    amount: 1,
    tickets: 10,
    desc: "回复单体兵力 4500×10（原价 1000 金）",
  },
  {
    id: "item-野营帐-1",
    category: "道具",
    kind: "item",
    label: "野营帐 ×1",
    target: "野营帐",
    amount: 1,
    tickets: 10,
    desc: "全队兵力与 SP 回满（原价 1000 金）",
  },
  {
    id: "item-智复丹-1",
    category: "道具",
    kind: "item",
    label: "智复丹 ×1",
    target: "智复丹",
    amount: 1,
    tickets: 25,
    desc: "回复全队谋略点 30（原价 2500 金）",
  },
  {
    id: "equip-短剑-1",
    category: "装备",
    kind: "equipment",
    label: "短剑 ×1",
    target: "短剑",
    amount: 1,
    tickets: 1,
    desc: "武器 · 剑（原价 100 金）",
  },
  {
    id: "equip-铜剑-1",
    category: "装备",
    kind: "equipment",
    label: "铜剑 ×1",
    target: "铜剑",
    amount: 1,
    tickets: 3,
    desc: "武器 · 剑（原价 300 金）",
  },
  {
    id: "equip-铜甲-1",
    category: "装备",
    kind: "equipment",
    label: "铜甲 ×1",
    target: "铜甲",
    amount: 1,
    tickets: 6,
    desc: "防具（原价 600 金）",
  },
  {
    id: "equip-铁剑-1",
    category: "装备",
    kind: "equipment",
    label: "铁剑 ×1",
    target: "铁剑",
    amount: 1,
    tickets: 8,
    desc: "武器 · 剑（原价 800 金）",
  },
  {
    id: "equip-铜盾-1",
    category: "装备",
    kind: "equipment",
    label: "铜盾 ×1",
    target: "铜盾",
    amount: 1,
    tickets: 10,
    desc: "盾牌（原价 1000 金）",
  },
  {
    id: "equip-铁甲-1",
    category: "装备",
    kind: "equipment",
    label: "铁甲 ×1",
    target: "铁甲",
    amount: 1,
    tickets: 15,
    desc: "防具（原价 1500 金）",
  },
  {
    id: "equip-闪电剑-1",
    category: "装备",
    kind: "equipment",
    label: "闪电剑 ×1",
    target: "闪电剑",
    amount: 1,
    tickets: 20,
    desc: "武器 · 剑（原价 2000 金）",
  },
  // 护腕 / 战靴 / 佩饰：按原价档位分区域递进，商城仅开放到已进入武器店档位 +1。
  ...EXTRA_EQUIPMENT.map((e) => ({
    id: `equip-${e.name}-1`,
    category: "装备" as const,
    kind: "equipment" as const,
    label: `${e.name} ×1`,
    target: e.name,
    amount: 1,
    tickets: Math.min(180, Math.max(1, Math.round(e.price / 100))),
    desc: `${EQUIP_TYPE_LABELS[e.equipType] ?? "装备"} · ${equipSummary(e)}（原价 ${e.price} 金）`,
  })),
];

/** 装备档位按原价分档：100 / 300 / 800 / 2000 / 6000 / 10000 / 30000 / 60000 / 150000。 */
const EQUIPMENT_TIER_MAX = [100, 300, 800, 2000, 6000, 10000, 30000, 60000, 150000];
export function equipmentTierOfPrice(price: number): number {
  const n = Math.max(0, Number(price) || 0);
  const i = EQUIPMENT_TIER_MAX.findIndex((max) => n <= max);
  return i < 0 ? EQUIPMENT_TIER_MAX.length + 1 : i + 1;
}

/** 武器店档位 = 该店最高价武器的价格档位；没有武器时按 1 档。 */
export function weaponShopTierOf(maxWeaponPrice: number): number {
  return maxWeaponPrice > 0 ? equipmentTierOfPrice(maxWeaponPrice) : 1;
}

export function mallOfferById(id: string): MallOffer | undefined {
  return KONGMING_MALL_OFFERS.find((o) => o.id === id);
}