/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.81",
  title: "元神碎片合成数量后台可配置（默认 10）；物品与出售列表显示原价",
  items: [
    "野外遭遇战的元神碎片合成数量改为网页管理端可设置（默认 10 枚合成 1 个对应武将元神，可设 1–999），后台调低门槛后旧档多余碎片自动折算为元神",
    "商店出售随身物品列表每行与部将物品列表新增显示物品原价多少金，出售价仍为原价 30%",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;