/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.41",
  title: "诸葛孔明传 v0.108.41 更新：世界地图桥梁按剧情解锁",
  items: [
    "修正桥面显示：桥梁叠在水面动画之上，不再出现角色直接横渡江面的问题",
    "新野桥改为事件解锁：刘表赠予新野（13005）后才出现并可供通行，之前无法提前过河",
    "荆州西桥改为事件解锁：刘表病危、伊籍指路（13007/13008）后才出现并可供通行",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;