/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.56",
  title: "诸葛孔明传 v0.108.56 更新：计策单体/群体效果与成功率",
  items: [
    "全体回复与伤害计策按原版「目标数 − 1」分摊，单体保持全额；回复量按施术者武力与智力较高者计算",
    "补齐计策成功率：按双方智力差查表，暗杀 / 叛离 / 缚杀 / 伪退计成功率减半，回复 / 招魂 / 血路计必中",
    "敌方 AI 群体计策改为按目标范围命中全体，回复计策优先治疗受伤友军，并逐目标判定成功率",
    "修复选择总攻后下一回合跳过指令选择的问题",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;