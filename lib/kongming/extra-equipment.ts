import type { EquipmentData } from "./data";

/**
 * 装备部位：沿用原版 equipType 0–4（武器 / 头盔 / 铠甲 / 盾牌 / 饰品），
 * 追加 5 护腕、6 战靴、7 佩饰三个新部位，专门承载暴击 / 闪避加成。
 */
export const EQUIP_TYPE_LABELS = ["武器", "头盔", "铠甲", "盾牌", "饰品", "护腕", "战靴", "佩饰"];
export const EQUIP_SLOT_COUNT = EQUIP_TYPE_LABELS.length;

/** 新增三个部位（护腕 5 / 战靴 6 / 佩饰 7）。 */
export type ExtraEquipType = 5 | 6 | 7;

export interface ExtraEquipSlot {
  type: ExtraEquipType;
  /** 部位短名，也是碎片库存的键：护腕 / 战靴 / 佩饰。 */
  key: string;
  /** 1 档装备名（千层塔碎片合成产物）。 */
  itemName: string;
  /** 1 档碎片名。 */
  fragmentName: string;
  /** 2 档装备名（3 件 1 档打造升级产物）。 */
  tier2Name: string;
}

/** 三个新增部位：各自 1 档 / 2 档装备名沿用既有档位装备表。 */
export const EXTRA_EQUIP_SLOTS: ExtraEquipSlot[] = [
  { type: 5, key: "护腕", itemName: "布护腕", fragmentName: "护腕1档碎片", tier2Name: "皮护腕" },
  { type: 6, key: "战靴", itemName: "麻鞋", fragmentName: "战靴1档碎片", tier2Name: "皮靴" },
  { type: 7, key: "佩饰", itemName: "平安结", fragmentName: "佩饰1档碎片", tier2Name: "铜铃" },
];

/** 三件 1 档打造升级为 1 件 2 档需要消耗的金。 */
export const EXTRA_FORGE_GOLD = 300;
/** 打造 2 档需要同部位 1 档装备的件数。 */
export const EXTRA_FORGE_PARTS = 3;

/** 按部位与档位（1 起）取新增部位装备名。 */
export function extraEquipNameOf(type: number, tier: number): string | null {
  const list = EXTRA_EQUIPMENT.filter((e) => e.equipType === type);
  if (!list.length) return null;
  return list[Math.max(0, Math.min(list.length - 1, Math.floor(tier) - 1))]?.name ?? null;
}

/** 装备 stats 索引：0/1 保留，2 攻、3 防、4 武、5 智、6 速、7 暴击、8 闪避。 */
export function equipCrit(e: EquipmentData | null | undefined) {
  return Number(e?.stats?.[7] ?? 0) || 0;
}
export function equipDodge(e: EquipmentData | null | undefined) {
  return Number(e?.stats?.[8] ?? 0) || 0;
}

interface NewEquipRow {
  type: number;
  names: string[];
  price: number[];
  /** 每个档位的暴击 / 闪避加成。 */
  crit: number[];
  dodge: number[];
}

const NEW_EQUIP_ROWS: NewEquipRow[] = [
  {
    type: 5, // 护腕：主暴击
    names: ["布护腕", "皮护腕", "铜护腕", "铁护腕", "钢护腕", "银护腕", "龙鳞护腕", "麒麟护腕", "天罡护腕"],
    price: [100, 300, 800, 2000, 6000, 10000, 30000, 60000, 150000],
    crit: [2, 4, 6, 9, 12, 15, 19, 23, 28],
    dodge: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    type: 6, // 战靴：主闪避
    names: ["麻鞋", "皮靴", "铜胫靴", "铁战靴", "钢战靴", "疾风靴", "腾云靴", "追月靴", "天行靴"],
    price: [100, 300, 800, 2000, 6000, 10000, 30000, 60000, 150000],
    crit: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    dodge: [2, 4, 6, 9, 12, 15, 19, 23, 28],
  },
  {
    type: 7, // 佩饰：暴击与闪避兼顾
    names: ["平安结", "铜铃", "玉佩", "虎符", "龙纹佩", "避水珠", "七星灯", "昆仑镜", "传国玉玺"],
    price: [100, 300, 800, 2000, 6000, 10000, 30000, 60000, 150000],
    crit: [1, 2, 3, 4, 6, 8, 10, 12, 15],
    dodge: [1, 2, 3, 4, 6, 8, 10, 12, 15],
  },
];

let nextExtraId = 900000;
export const EXTRA_EQUIPMENT: EquipmentData[] = NEW_EQUIP_ROWS.flatMap((row) =>
  row.names.map((name, i) => ({
    id: nextExtraId++,
    name,
    equipType: row.type,
    attackCount: 1,
    weaponType: 1,
    stats: [0, 0, 0, 0, 0, 0, 0, row.crit[i], row.dodge[i]],
    description: `${EQUIP_TYPE_LABELS[row.type]}（${i + 1} 档）${row.crit[i] ? ` 暴击 +${row.crit[i]}%` : ""}${row.dodge[i] ? ` 闪避 +${row.dodge[i]}%` : ""}`,
    price: row.price[i],
  })),
);

/** 新装备按档位索引，供商店 / 商城按区域档位取货。 */
export function extraEquipmentOfTier(type: number, tier: number): EquipmentData | null {
  const list = EXTRA_EQUIPMENT.filter((e) => e.equipType === type);
  if (!list.length) return null;
  return list[Math.max(0, Math.min(list.length - 1, tier - 1))] ?? null;
}

export function equipSummary(e: EquipmentData | null | undefined): string {
  if (!e) return "";
  const parts: string[] = [];
  const atk = e.stats?.[2] ?? 0;
  const def = e.stats?.[3] ?? 0;
  const str = e.stats?.[4] ?? 0;
  const ler = e.stats?.[5] ?? 0;
  const spd = e.stats?.[6] ?? 0;
  const crit = equipCrit(e);
  const dodge = equipDodge(e);
  if (atk) parts.push(`攻+${atk}`);
  if (def) parts.push(`防+${def}`);
  if (str) parts.push(`武+${str}`);
  if (ler) parts.push(`智+${ler}`);
  if (spd) parts.push(`速+${spd}`);
  if (crit) parts.push(`暴+${crit}%`);
  if (dodge) parts.push(`闪+${dodge}%`);
  return parts.join(" ");
}