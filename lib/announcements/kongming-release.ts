/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.82",
  title: "商城元神价格提升并按当前货架碎片合成价浮动；物品列表与商店购买显示原价",
  items: [
    "商城元神价格整体提升并改为按本货架武将碎片合成 1 个元神的价格浮动（随机元神≈碎片合成价，稀有×2.5，指定×1.4，刷新货架重新浮动；券价按 100 金≈1 券同步提升）",
    "商店购买列表、出售列表、部将物品 / 装备 / 寄存物品与战斗宝物列表均显示物品原价多少金",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;