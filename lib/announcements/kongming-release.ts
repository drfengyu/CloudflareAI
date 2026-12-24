/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.58",
  title: "诸葛孔明传 v0.108.58 更新：修复读档卡死、出宫殿队伍隐身与计策触屏卡住",
  items: [
    "修复旧档 / 缺字段存档读取时因缺宝箱记录、阵形、SP 或武将装备字段导致首帧渲染崩溃的问题",
    "修复从宫殿等门口场景切出时队员叠在队长格只显示一人的问题，改为在落点周围空地排开队伍",
    "战场计策技能格、目标提示、目标武将和宝物列表补齐触屏点击；目标选择按 K 可退回计策列表，SP 不足时直接提示",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;