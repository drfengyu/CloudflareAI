/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.7",
  title: "诸葛孔明传 v0.108.7 更新：敌将谋略、计策目标切换与施法特效",
  items: [
    "敌将「部将」页按原版 EnemySkills 显示谋略（曹操＝火神计 / 完复计 / 免击计 / 解策计 / 暗杀计 / 解阵计，谋 290），敌方用计改按自家谋略点扣",
    "谋略列表同系只留最高阶（火 / 水 / 木 / 回复各一条）；选目标时右键或 A·D 切「单体 ↔ 全体」，J 确认",
    "施放计策在受术者身上播火 / 水 / 木 / 回复四色特效与冲击环，播完再结算伤害或回复",
    "战斗血条改按敌我共用基准取长短，各将不再一律顶满格",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
