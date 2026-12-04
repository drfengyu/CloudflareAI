/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.5",
  title: "诸葛孔明传 v0.108.5 更新：袁术战后回城剧情修复，谋略统一 SP，队伍可调序",
  items: [
    "袁术战胜利后回徐州城门，朱灵、路昭会按原版对话离队；杀车胄后陈登即便队伍满编也会入队，不再卡住徐州曹操战",
    "谋略统一消耗 SP，界面不再出现「计力」；住宿、野营帐与剧情歇息都会同时回满兵力与 SP",
    "军帐队伍页可以调整武将顺序：J 拿起、W/S 移动、再按 J 放下，行首即队长",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
