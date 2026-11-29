/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.3",
  title: "诸葛孔明传 v0.108.3 更新：撤回武器店阻挡改动，室内阴影问题定位中",
  items: [
    "撤回上一版对徐州武器店阻挡格的改动，店内可走范围恢复原版口径",
    "室内地板边缘的阴影断成一段段、角落有孤立小方块的问题已定位到背景装饰层，正在按原版画面对齐",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
