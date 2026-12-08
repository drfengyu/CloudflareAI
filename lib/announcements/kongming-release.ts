/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.19",
  title: "诸葛孔明传 v0.108.19 更新：渡口行船跟镜头与敌方随机变阵",
  items: [
    "修掉坐船时船不跟镜头：行船改为同步更新船 NPC 坐标，船与镜头一起走，不再出现整屏纯海、队伍和船都不见；靠岸仍按原版落在最后一个航点",
    "敌方随机变阵按原版 AttackAI.Select 接入：按兵力比例取档、随机分攻击计策 / 回复计策 / 变阵 / 增益计策，变阵要求敌我五人存活且当前是默认阵形",
    "变阵执行按原版 FormationExecuteCommand：地形不符会报「摆阵失败」，成功报「摆起了 ××阵」，阵形站位与攻防倍率敌我同步生效",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
