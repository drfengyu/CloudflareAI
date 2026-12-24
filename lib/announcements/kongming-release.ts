/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.55",
  title: "诸葛孔明传 v0.108.55 更新：千层塔胜利金与经验下调为 1/5",
  items: [
    "千层塔胜利奖励的金与经验统一下调为原来的 1/5，四舍五入取整并保留最低 1 点",
    "战斗结算与千层塔面板的本层胜利奖励预告同步按新公式显示",
    "每 5 层金仙丹与每 10 层剧情武将元神 ×5 掉落保持不变",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;