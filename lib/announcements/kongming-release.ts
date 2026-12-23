/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.43",
  title: "诸葛孔明传 v0.108.43 更新：修复新野时期场景与宫殿出门、新野城门",
  items: [
    "新野建成初期 / 建成后期 / 新野三张地图按时期裁切，只显示对应阶段的城镇画面，不再拼入其它时期场景",
    "重新对齐新野三个阶段的左右与南门传送点及碰撞范围，踩到城门可正常回到大地图",
    "修复江夏宫殿等 17 座宫殿出口门位偏移：从门洞向下即可出宫，不再被门墙挡住卡死",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;