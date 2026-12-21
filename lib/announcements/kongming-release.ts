/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.32",
  title: "诸葛孔明传 v0.108.32 更新：修复场景进出回踩、原版战斗转场与剧情战首领最高星",
  items: [
    "修复进出场景回踩大地图再被拉回新场景、卡死无法移动：入场保护范围同时覆盖传送点与 when=1/3 剧情事件，落脚点被障碍挤到旁边一格也会把门格纳入保护，自动寻路切场景后立即停步不再沿用旧方向",
    "按原版还原战斗触发过渡动画与音效：所有战斗先播放 Battle_Start 音效与原版 8 帧遇敌动画（1.5 秒 alpha 闪烁 + 0.5 秒收幕），野外遭遇战与剧情战统一生效",
    "非野外剧情战敌方首领固定为当前最高星级（ENEMY_MAX_STAR = 10★），其余部将随机 1~10★，野外遭遇战保持全员随机",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;