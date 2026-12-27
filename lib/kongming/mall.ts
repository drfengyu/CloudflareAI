/**
 * 军帐 · 商城：分「元神 / 武器 / 防具 / 碎片 / 其他」五个分区，每区最多展示 6 件商品。
 *
 * - 每件商品可标金价（`gold`）与券价（`tickets`）；`gold` 缺省表示券购专属。
 * - 装备按「城镇售卖等级」（已进入过的最高档武器店，1–9 档）限制：
 *     · 金购买：档位 ≤ 当前城镇售卖等级
 *     · 券购买：档位 ≤ 当前城镇售卖等级 + 1（高一档）
 * - 货架按「日期 + 刷新次数」派生出的种子确定性生成（`mallShelfFor`），
 *   每天 3 次免费刷新，之后每次刷新消耗 1 张当期活动券。
 * - 券的扣减必须走服务端 `buyKongmingMallOfferAction`：客户端只传定价档 id
 *   （`coupon-<张数>` 或 `mall-refresh`），由服务端按 `mallOfferById` 校验并扣券。
 */

import { EQUIP_TYPE_LABELS } from "./extra-equipment";

export type MallTab = "元神" | "武器" | "防具" | "碎片" | "其他";
export const MALL_TABS: MallTab[] = ["元神", "武器", "防具", "碎片", "其他"];
export const MALL_TAB_DESC: Record<MallTab, string> = {
  元神: "随机或指定武将的元神；元神价按本货架武将碎片合成 1 个元神的价格浮动",
  武器: "刀剑枪斧弓戟；金购不超过当前城镇售卖等级，券购可高一档",
  防具: "盔甲盾与护腕、战靴、佩饰；金购不超过当前城镇售卖等级，券购可高一档",
  碎片: "武将碎片，每 10 枚可在「部将 · 元神」页合成 1 个随机常驻武将元神",
  其他: "回复丹药、野营帐与稀有坐骑饰品",
};

/** 每个分区最多展示的商品数。 */
export const MALL_PER_TAB = 6;
/** 每天免费刷新次数；用完后每次刷新消耗 1 张当期券。 */
export const MALL_FREE_REFRESH_PER_DAY = 3;
export const MALL_REFRESH_TICKET_COST = 1;
/** 服务端扣券用的「刷新货架」定价 id。 */
export const MALL_REFRESH_OFFER_ID = "mall-refresh";
/** 元神页：10 枚武将碎片合成 1 个随机常驻武将元神。 */
export const MALL_SHARD_COST = 10;
/** 单笔券价上限（与后台单次最多兑换张数一致的保守上限）。 */
export const MALL_MAX_TICKETS = 200;

export type MallOfferKind = "soul-random" | "soul-rare" | "soul-fixed" | "item" | "equipment" | "shard";

export interface MallOffer {
  id: string;
  tab: MallTab;
  kind: MallOfferKind;
  /** 展示名（含数量），如「铜剑 ×1」。 */
  label: string;
  /** 发放目标：道具 / 装备名、指定元神武将名；随机类不填。 */
  target?: string;
  amount: number;
  /** 券价（当期活动券张数）。 */
  tickets: number;
  /** 金价（金）；缺省表示券购专属（超出当前城镇售卖等级的装备）。 */
  gold?: number;
  /** 装备档位（1–10）；非装备为 0，不受城镇售卖等级限制。 */
  tier: number;
  desc: string;
  /** 文字图标（没有立绘时显示的大字）。 */
  glyph: string;
  /** sprite 立绘路径（/game-assets/...）。 */
  image?: string;
  /** 元神类：用该武将的 sprite 立绘（由界面按 modelTexture 解析着色）。 */
  soulOf?: string;
}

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

/** 券价：按 100 金 ≈ 1 张券折算，至少 1 张、最多 180 张。 */
export function ticketsOfGold(price: number): number {
  return Math.min(180, Math.max(1, Math.round((Number(price) || 0) / 100)));
}

/* ------------------------------ 种子与洗牌 ------------------------------ */

/** FNV-1a 字符串散列：把「日期 / 刷新次数」等文本转成 32 位种子。 */
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32：小而稳定的确定性随机数发生器，保证同一种子生成同一批货架。 */
function mulberry32(seed: number): () => number {
  let a = (seed || 1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 某个日期第 `freeUsed + 1` 次免费刷新 / 第 `paidCount + 1` 次用券刷新后的货架种子。 */
export function mallNextSeed(dateKey: string, freeUsed: number, paidCount: number): number {
  return hashSeed(`km-mall:${dateKey}:f${Math.max(0, freeUsed)}:p${Math.max(0, paidCount)}`);
}

/* ------------------------------ 静态商品候选 ------------------------------ */

/** 有立绘的消耗品（与每日签到立绘同源）。 */
const ITEM_ART: Record<string, string> = {
  赤心丹: "/game-assets/kongming/checkin/01-chixindan.jpg",
  铜仙丹: "/game-assets/kongming/checkin/02-tongxiandan.jpg",
  招魂丹: "/game-assets/kongming/checkin/03-zhaohundan.jpg",
  银仙丹: "/game-assets/kongming/checkin/04-yinxiandan.jpg",
  野营帐: "/game-assets/kongming/checkin/05-yeyingzhang.jpg",
  智复丹: "/game-assets/kongming/checkin/06-zhifudan.jpg",
  金仙丹: "/game-assets/kongming/checkin/07-jinxiandan.jpg",
};

const ITEM_SEEDS: Array<{ target: string; amount: number; gold: number; tickets: number; desc: string }> = [
  { target: "赤心丹", amount: 2, gold: 100, tickets: 1, desc: "回复单体兵力（原价 50 金 / 个）" },
  { target: "招魂丹", amount: 1, gold: 100, tickets: 1, desc: "复活阵亡武将并回满兵力（原价 100 金）" },
  { target: "铜仙丹", amount: 1, gold: 100, tickets: 1, desc: "回复单体兵力 500×10（原价 100 金）" },
  { target: "银仙丹", amount: 1, gold: 500, tickets: 5, desc: "回复单体兵力 1000×10（原价 500 金）" },
  { target: "金仙丹", amount: 1, gold: 1000, tickets: 10, desc: "回复单体兵力 4500×10（原价 1000 金）" },
  { target: "野营帐", amount: 1, gold: 1000, tickets: 10, desc: "全队兵力与 SP 回满（原价 1000 金）" },
  { target: "智复丹", amount: 1, gold: 2500, tickets: 25, desc: "回复全队谋略点 30（原价 2500 金）" },
];

const SOUL_SEEDS: Array<{ id: string; kind: "soul-random" | "soul-rare"; label: string; amount: number; desc: string; glyph: string }> = [
  { id: "soul-random-1", kind: "soul-random", label: "随机武将元神 ×1", amount: 1, desc: "随机一名常驻武将的元神 ×1，集齐 10 个可合成 1★ 武将", glyph: "魂" },
  { id: "soul-random-3", kind: "soul-random", label: "随机武将元神 ×3", amount: 3, desc: "随机一名常驻武将的元神 ×3，集齐 10 个可合成 1★ 武将", glyph: "魂" },
  { id: "soul-random-10", kind: "soul-random", label: "随机武将元神 ×10", amount: 10, desc: "随机一名常驻武将的元神 ×10，可直接合成 1★ 武将或用于升星", glyph: "魂" },
  { id: "soul-rare-1", kind: "soul-rare", label: "稀有武将元神 ×1", amount: 1, desc: "随机一名 SSR / Ultra 武将的元神 ×1", glyph: "稀" },
  { id: "soul-rare-3", kind: "soul-rare", label: "稀有武将元神 ×3", amount: 3, desc: "随机一名 SSR / Ultra 武将的元神 ×3", glyph: "稀" },
];

/**
 * 元神价格（金）：不再使用旧低价，改为按「本货架武将碎片合成 1 个元神的价格」浮动。
 * - 随机元神 = 碎片合成价 × 数量（3 个 94 折、10 个 88 折），每个货架 ±12% 浮动；
 * - 稀有元神 = 碎片合成价 × 2.5 × 数量（3 个 94 折），±15% 浮动；
 * - 指定常驻武将元神 = 碎片合成价 × 1.4，±12% 浮动。
 * 取整到 10 金；券价按 100 金 ≈ 1 张券折算。
 */
export const SOUL_RARE_PRICE_FACTOR = 2.5;
export const SOUL_FIXED_PRICE_FACTOR = 1.4;

function roundGoldTo10(n: number): number {
  return Math.max(10, Math.round((Number(n) || 0) / 10) * 10);
}

/** 当前货架「武将碎片」合成 1 个元神的价格：在售碎片的每枚均价 × MALL_SHARD_COST，取整到 10 金。 */
export function shardSynthesisGoldOf(shards: ReadonlyArray<{ amount: number; gold?: number }>): number {
  let sumGold = 0;
  let sumAmount = 0;
  for (const s of shards) {
    const amount = Math.floor(Number(s.amount) || 0);
    const gold = Number(s.gold) || 0;
    if (amount > 0 && gold > 0) {
      sumGold += gold;
      sumAmount += amount;
    }
  }
  const fallbackUnit = 75;
  const unitGold = sumAmount > 0 ? sumGold / sumAmount : fallbackUnit;
  return roundGoldTo10(unitGold * MALL_SHARD_COST);
}

function fluctuateGold(base: number, rng: () => number, spread: number): number {
  const delta = (rng() * 2 - 1) * spread;
  return roundGoldTo10(base * (1 + delta));
}

function soulGoldOf(
  seed: { kind: "soul-random" | "soul-rare"; amount: number },
  shardSynthGold: number,
  rng: () => number,
): number {
  const rare = seed.kind === "soul-rare";
  const unitBase = shardSynthGold * (rare ? SOUL_RARE_PRICE_FACTOR : 1);
  const bulkFactor = seed.amount >= 10 ? 0.88 : seed.amount >= 3 ? 0.94 : 1;
  return fluctuateGold(unitBase * Math.max(1, seed.amount) * bulkFactor, rng, rare ? 0.15 : 0.12);
}

const SHARD_SEEDS: Array<{ amount: number; gold: number; tickets: number }> = [
  { amount: 1, gold: 90, tickets: 1 },
  { amount: 2, gold: 170, tickets: 2 },
  { amount: 3, gold: 240, tickets: 2 },
  { amount: 5, gold: 380, tickets: 4 },
  { amount: 8, gold: 580, tickets: 6 },
  { amount: 10, gold: 700, tickets: 7 },
  { amount: 15, gold: 1000, tickets: 10 },
  { amount: 20, gold: 1280, tickets: 13 },
];

/* ------------------------------ 货架生成 ------------------------------ */

export interface MallEquipInfo {
  name: string;
  equipType: number;
  price: number;
  summary: string;
}

export interface MallPoolChar {
  name: string;
  rarity: string;
}

export interface MallShelfInput {
  /** 当前城镇售卖等级（已进入过的最高档武器店，1–9）。 */
  townTier: number;
  /** 当日货架种子（同一天、同一次刷新确定同一批商品）。 */
  seed: number;
  /** 常驻招募池（随机元神 / 指定元神从池中取）。 */
  pool: MallPoolChar[];
  /** 全部可售装备（含新增部位装备）。 */
  equipment: MallEquipInfo[];
}

/** 武器 / 防具分区对应的装备部位（原版 0 武器；1 头盔 / 2 铠甲 / 3 盾牌；新增 5 护腕 / 6 战靴 / 7 佩饰）。 */
const WEAPON_TYPES = new Set([0]);
const ARMOR_TYPES = new Set([1, 2, 3, 5, 6, 7]);
/** 原版 4 类稀有坐骑 / 书籍 / 宝饰：放进「其他」当奢侈品。 */
const LUXURY_TYPES = new Set([4]);

/** 装备商品文字图标：取名字末字（剑 / 刀 / 甲 / 盾 / 靴 / 佩…）。 */
function equipGlyph(name: string): string {
  return name.trim().slice(-1) || "装";
}

function equipmentOffersOf(
  tab: MallTab,
  list: MallEquipInfo[],
  townTier: number,
): { goldPool: MallOffer[]; couponOnlyPool: MallOffer[] } {
  const goldPool: MallOffer[] = [];
  const couponOnlyPool: MallOffer[] = [];
  for (const eq of list) {
    if (!eq.name || eq.price <= 0) continue;
    const tier = equipmentTierOfPrice(eq.price);
    if (tier > townTier + 1) continue;
    const base: MallOffer = {
      id: `equip-${eq.name}-1`,
      tab,
      kind: "equipment",
      label: `${eq.name} ×1`,
      target: eq.name,
      amount: 1,
      tickets: ticketsOfGold(eq.price),
      tier,
      desc: `${EQUIP_TYPE_LABELS[eq.equipType] ?? "装备"} · ${eq.summary}（原价 ${eq.price} 金）`,
      glyph: equipGlyph(eq.name),
    };
    if (tier <= townTier) goldPool.push({ ...base, gold: eq.price });
    else couponOnlyPool.push({ ...base, desc: `${base.desc} · 券购专属（高于城镇售卖等级一档）` });
  }
  return { goldPool, couponOnlyPool };
}

/** 从金购池里按档位从高到低轮流取货：高两档优先，档位之间穿插，保证货架有层次又能刷到不同装备。 */
function pickGoldEquipment(pool: MallOffer[], count: number, rng: () => number): MallOffer[] {
  if (count <= 0) return [];
  const byTier = new Map<number, MallOffer[]>();
  for (const o of pool) {
    const list = byTier.get(o.tier) ?? [];
    list.push(o);
    byTier.set(o.tier, list);
  }
  const tiers = [...byTier.keys()].sort((a, b) => b - a);
  for (const t of tiers) byTier.set(t, shuffle(byTier.get(t)!, rng));
  const out: MallOffer[] = [];
  for (let round = 0; out.length < count; round++) {
    let added = false;
    for (const t of tiers) {
      const group = byTier.get(t)!;
      if (round < group.length) {
        out.push(group[round]);
        added = true;
        if (out.length >= count) break;
      }
    }
    if (!added) break;
  }
  return out;
}

function equipmentShelfFor(tab: MallTab, list: MallEquipInfo[], townTier: number, rng: () => number): MallOffer[] {
  const { goldPool, couponOnlyPool } = equipmentOffersOf(tab, list, townTier);
  // 券购（高一档）最多占 3 席，其余给金购商品；档位不够时全部由金购池补齐。
  const couponOnly = shuffle(couponOnlyPool, rng).slice(0, Math.min(3, MALL_PER_TAB));
  const goldPart = pickGoldEquipment(goldPool, MALL_PER_TAB - couponOnly.length, rng);
  return shuffle([...goldPart, ...couponOnly], rng).slice(0, MALL_PER_TAB);
}

/**
 * 生成当日商城 5 个分区的货架（每区 ≤ 6 件）：
 * 同一种子必得同一批商品，刷新即换种子换一批。
 */
export function mallShelfFor(input: MallShelfInput): Record<MallTab, MallOffer[]> {
  const townTier = Math.max(1, Math.min(10, Math.floor(Number(input.townTier) || 1)));
  const rng = mulberry32((input.seed || 1) >>> 0);
  const shelf: Record<MallTab, MallOffer[]> = { 元神: [], 武器: [], 防具: [], 碎片: [], 其他: [] };

  // 碎片：8 档随机取 6 档（先定碎片货架，元神价格按「本货架 10 枚碎片的合成价」浮动）。
  const shardShelf: MallOffer[] = shuffle(SHARD_SEEDS, rng).slice(0, MALL_PER_TAB).map((s) => ({
    id: `shard-${s.amount}`,
    tab: "碎片" as const,
    kind: "shard" as const,
    label: `武将碎片 ×${s.amount}`,
    amount: s.amount,
    tickets: s.tickets,
    gold: s.gold,
    tier: 0,
    desc: `武将碎片 ×${s.amount}，每 ${MALL_SHARD_COST} 枚可在元神页合成 1 个随机常驻武将元神`,
    glyph: "碎",
  }));
  shelf.碎片 = shardShelf;
  const shardSynthGold = shardSynthesisGoldOf(shardShelf);
  const soulPriceNote = `元神价按本货架碎片合成价浮动（10 枚碎片≈${shardSynthGold} 金）`;

  // 元神：5 个通用福袋 + 3 名当日指定的常驻武将（带武将 sprite 立绘），随机取 6 件。
  const fixedNames = shuffle(input.pool, rng).slice(0, 3);
  const soulCandidates: MallOffer[] = [
    ...SOUL_SEEDS.map((s) => {
      const gold = soulGoldOf(s, shardSynthGold, rng);
      return {
        ...s,
        tab: "元神" as const,
        tier: 0,
        gold,
        tickets: ticketsOfGold(gold),
        desc: `${soulPriceNote} · ${s.desc}`,
      };
    }),
    ...fixedNames.map((p) => {
      const gold = fluctuateGold(shardSynthGold * SOUL_FIXED_PRICE_FACTOR, rng, 0.12);
      return {
        id: `soul-${p.name}-1`,
        tab: "元神" as const,
        kind: "soul-fixed" as const,
        label: `${p.name} 元神 ×1`,
        target: p.name,
        amount: 1,
        tickets: ticketsOfGold(gold),
        gold,
        tier: 0,
        desc: `${soulPriceNote} · 指定「${p.name}」${p.rarity ? `（${p.rarity}）` : ""}的元神 ×1，集齐 10 个可直接合成 1★ ${p.name}`,
        glyph: "魂",
        soulOf: p.name,
      };
    }),
  ];
  shelf.元神 = shuffle(soulCandidates, rng).slice(0, MALL_PER_TAB);

  // 武器 / 防具：金购不超过当前城镇售卖等级，券购可高一档（最多 3 件）。
  const weapons = input.equipment.filter((e) => WEAPON_TYPES.has(e.equipType));
  const armors = input.equipment.filter((e) => ARMOR_TYPES.has(e.equipType));
  shelf.武器 = equipmentShelfFor("武器", weapons, townTier, rng);
  shelf.防具 = equipmentShelfFor("防具", armors, townTier, rng);

  // 其他：7 种丹药 / 野营帐 + 稀有坐骑饰品（同样受城镇售卖等级 + 券高一档限制），随机取 6 件。
  const itemOffers: MallOffer[] = ITEM_SEEDS.map((it) => ({
    id: `item-${it.target}-${it.amount}`,
    tab: "其他" as const,
    kind: "item" as const,
    label: `${it.target} ×${it.amount}`,
    target: it.target,
    amount: it.amount,
    tickets: it.tickets,
    gold: it.gold,
    tier: 0,
    desc: it.desc,
    glyph: it.target.trim().slice(-1) || "物",
    image: ITEM_ART[it.target],
  }));
  const luxuries = equipmentOffersOf("其他", input.equipment.filter((e) => LUXURY_TYPES.has(e.equipType)), townTier);
  const otherCandidates: MallOffer[] = [...itemOffers, ...luxuries.goldPool, ...luxuries.couponOnlyPool];
  shelf.其他 = shuffle(otherCandidates, rng).slice(0, MALL_PER_TAB);

  return shelf;
}

/* ------------------------------ 服务端定价档 ------------------------------ */

export interface MallCouponCharge {
  id: string;
  /** 本次要扣的当期活动券张数。 */
  tickets: number;
  label: string;
}

/** 商城券购定价 id：`coupon-<张数>`，服务端按张数扣券（奖励由客户端发放）。 */
export function mallCouponOfferId(tickets: number): string {
  const n = Math.max(1, Math.min(MALL_MAX_TICKETS, Math.floor(Number(tickets) || 1)));
  return `coupon-${n}`;
}

/**
 * 服务端按 offerId 取要扣的券数：
 * - `mall-refresh`：用券刷新货架（1 张）
 * - `coupon-<n>`：商城内任意券购商品，按展示价 n 张扣券
 */
export function mallOfferById(id: string): MallCouponCharge | undefined {
  const key = String(id ?? "").trim();
  if (key === MALL_REFRESH_OFFER_ID) {
    return { id: key, tickets: MALL_REFRESH_TICKET_COST, label: "刷新商城货架" };
  }
  const m = /^coupon-(\d{1,3})$/.exec(key);
  if (!m) return undefined;
  const tickets = Number(m[1]);
  if (!Number.isFinite(tickets) || tickets < 1 || tickets > MALL_MAX_TICKETS) return undefined;
  return { id: key, tickets, label: `${tickets} 张券的商城商品` };
}