/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.54",
  title: "诸葛孔明传 v0.108.54 更新：千层塔敌方星级上限提高到 15★",
  items: [
    "千层塔敌方星级上限由 10★ 提高到 15★，仅作用于千层塔，剧情战与野外遭遇仍保持 10★ 上限",
    "千层塔第 1 层从 1★ 起步，每 7 层提升 1★，第 99 层起达到 15★ 上限，100 层内可完整体验全部星级",
    "千层塔面板的敌方阵容与规则区同步标注「1★ 起步 · 上限 15★」",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;