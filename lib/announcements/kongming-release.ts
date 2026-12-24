/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.57",
  title: "诸葛孔明传 v0.108.57 更新：兵力 ×10 后回复 / 伤害计策结算复核",
  items: [
    "复核兵力 ×10 后的计策结算：伤害计策与回复计策均按 HP_MULT 同步放大，全体继续按目标数 −1 分摊",
    "修复减策计 / 杀毒计 / 烟遁计 / 解策计 / 血路计等辅助计策被误当回复计策回血的问题，敌方 AI 同步修正",
    "招魂计改为只选择已阵亡的我方武将并按最大兵力复归",
    "修复普攻公式把兵力上限钳在 65535 导致高兵力武将伤害被截断的问题",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;