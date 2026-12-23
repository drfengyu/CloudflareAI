/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.46",
  title: "诸葛孔明传 v0.108.46 更新：每日签到日历与物品立绘",
  items: [
    "探索顶部资源条与功能菜单顶栏新增「签到」入口，未签到时带红点提示",
    "每日签到面板按本周周一至周日日历展示：日期、今日状态、已签到 / 未开启 / 已错过，并配赤心丹 / 铜仙丹 / 招魂丹 / 银仙丹 / 野营帐 / 智复丹 / 金仙丹七件奖励物品立绘",
    "签到奖励每日限领一次并写入存档 checkinDates，领取后物品进入武将随身物品栏，支持 J 快捷领取",
    "取消根菜单残留的「军帐功能区」标题块与中军大帐文案，统一改为功能菜单",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;