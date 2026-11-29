/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.2",
  title: "诸葛孔明传 v0.108.2 更新：徐州武器店按坐标补齐阻挡、坐标网格可标阻挡格",
  items: [
    "徐州武器店内地板边缘、左侧墙脚与四处兵器架、箭袋的格子补上阻挡，不再能站到墙里或站到兵器架上",
    "对着坐标网格报格子即可改：新增按格子清单增删阻挡的工具，改完自动校验店门到柜台、出口是否仍然走得通",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
