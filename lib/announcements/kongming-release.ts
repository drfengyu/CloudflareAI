/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.18",
  title: "诸葛孔明传 v0.108.18 更新：战斗头像分侧与敌方头像镜像",
  items: [
    "战斗头像按原版口径分侧：我方行动显示左框，敌方行动显示右框，不再把敌将头像放进我方头像框；攻击演出优先显示正在出手那一位",
    "右侧敌将头像改为水平镜像，与我方头像相对；敌方出手时右框换成出手的那名敌将，平时常驻敌军主将",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
