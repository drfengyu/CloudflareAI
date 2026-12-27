/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.83",
  title: "券房 16×15 柜台重做并取消右柜台常驻招募；修复出门落点与第二章冀州东南村 NPC 对话",
  items: [
    "券房参照原版武器店 16×15 布局重做：6 格柜台、双 NPC 站柜台后、取消中间大空场；左券商仍办孔明券 / 军资兑换，右掌柜只办寄存与取回，常驻武将招募统一从顶部「召唤」进入",
    "修复券房出门落点：回城落在门前空地而非三面是墙的门洞，出房后可直接移动，不再有卡死感",
    "修复第二章冀州东南村 5 名村民只剩静贴图、无法对话的问题：改为动态 NPC 常显并播放各自原版 514xx.lua 台词",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;