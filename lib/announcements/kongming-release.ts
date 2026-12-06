/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.11",
  title: "诸葛孔明传 v0.108.11 更新：谋略特效可见性",
  items: [
    "修复谋略帧动画「看不到」：特效被角色贴图整块盖住，现压到角色之上，火计 / 水计 / 石计 / 回复 / 招魂逐帧演出都能看见",
    "特效尺寸回到原版 AnimEffect 比例：一格高、底边与角色脚底对齐，敌我两侧各自贴在自己身上",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
