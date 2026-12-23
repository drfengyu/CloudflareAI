/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.50",
  title: "诸葛孔明传 v0.108.50 更新：部将模块补回装备功能页签",
  items: [
    "部将模块页签补回「装备」功能块：部将详情 / 武将上下阵 / 队列顺序 / 装备 / 元神 / 图鉴，底部快捷栏点「部将」或用 Q/E 切换页签即可进入装备页",
    "装备页可切换出战武将、查看 8 个装备部位并卸下已装备物品，从随身物品栏选择可装备物品穿戴；底部导航在装备页仍归入部将",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;