/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.80",
  title: "野外遭遇战概率掉落「元神碎片」：随机本场参战敌方（含杂兵），集满 5 枚自动合成对应武将元神",
  items: [
    "野外遭遇战胜利新增 30% 独立概率掉落 1 枚「元神碎片」：从本场实际参战的随机敌方中选取，敌将与兵士 / 山贼 / 海贼 / 黄巾贼等杂兵都可能掉落；同一武将集满 5 枚自动合成 1 个该武将元神",
    "部将 → 元神页新增「元神碎片」进度条，显示各武将当前碎片（如 兵士 3/5）；旧存档自动兼容，碎片随存档 / 刷新保留",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;