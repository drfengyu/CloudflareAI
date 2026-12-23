/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.53",
  title: "诸葛孔明传 v0.108.53 更新：千层塔 100 层封顶，敌将等级 Lv.1 起步、星级 5★ 起步",
  items: [
    "千层塔最高 100 层：赛季层数、最高通关层数、读档与胜利推进统一封顶 100 层，第 100 层胜利后不再进入 101 层",
    "千层塔敌将等级改为从第 1 层 Lv.1 开始、每层 +1，到第 100 层 Lv.100，不再跟随队伍等级",
    "千层塔敌将星级从第 1 层 5★ 起步，每 16 层提升 1★，第 81 层起达到 10★",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;