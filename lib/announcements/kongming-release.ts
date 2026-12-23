/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.42",
  title: "诸葛孔明传 v0.108.42 更新：军帐功能区重制与探索 HUD",
  items: [
    "探索时按 K 打开全屏军帐功能区：暗金顶栏资源条、左侧队伍统计与快捷按钮、右侧 3 列功能卡片、底部导航栏，支持 W/S 光标与 J/K 操作",
    "探索画面新增顶部章节场景与资源条及底部快捷功能栏；进入军帐功能区时隐藏虚拟方向键，避免遮挡",
    "标题页恢复原版 Logo 标题画面；军帐子页面统一暗金边框与标题配色",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;