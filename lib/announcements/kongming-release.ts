/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.33",
  title: "诸葛孔明传 v0.108.33 更新：修复周仓战入队与奖励、推进关定家剧情",
  items: [
    "修复周仓战胜利后周仓未加入队伍：补齐原版 BattleAddRoleDynamicScript 执行，周仓自动上阵入队并补装备，满编时优先下阵常驻招募武将",
    "补齐周仓战原版奖励：铜斧、皮甲、皮帽、皮盾各 1 件按 TurnEnd(1) 剧情脚本发放到队伍随身物品栏",
    "修复关定家反复提示「快把山贼消灭了吧」卡关：周仓入队后 HasRole(127) 成立，可正常送关平并前往冀州刘备居推进桃园相聚剧情",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;