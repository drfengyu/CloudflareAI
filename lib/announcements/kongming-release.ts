/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.39",
  title: "诸葛孔明传 v0.108.39 更新：界面统一优化与第三章第二村庄剧情修复",
  items: [
    "对话框文字可读性重做：固定暗色底板与金色描边，暖白加粗文字配暗色阴影，名字牌改为暗红金边铭牌，是/否选项改为高亮按钮",
    "统一优化军帐/券房/商城弹窗、武器道具店交易窗口与序章剧情窗口：暗金双层描边、红金标题栏、加宽交易窗、页签与选中/悬停行、金色滚动条和挂角暗角",
    "修复第三章第二村庄（荆州村子·二）卡剧情：按原版 QuestEvent.gateway 入口触发 13003 何仪战，进村自动对话并进入 3-何仪战",
    "补齐全部 14 个场景 20 个 TransitionEntrance 入口事件的 gateway 坐标，修复其它章节入口剧情因站位偏移而不触发的问题",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;