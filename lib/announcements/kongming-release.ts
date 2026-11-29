/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.4",
  title: "诸葛孔明传 v0.108.4 更新：徐州武器店去掉多余暗块，地板恢复干净",
  items: [
    "徐州武器店地板上那一块块断开的暗影与角落小方块已清掉，地板恢复整片干净，兵器架与箭袋位置不变",
    "室内阴影改按原版分层重导，其余店铺、民居的同类暗块可按同一方式逐间核对处理",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
