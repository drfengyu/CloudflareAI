/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.86",
  title: "全场景出口落点对齐：朝出口方向一步即可出门",
  items: [
    "修复民房、密室、洞窟、帐篷、城寨、城门等入口落点与出口错位：进门后朝出口方向走一步即可出去，不再需要先按左或右",
    "全量检查全部 170 个场景共 667 个入口落点，修正 55 处贴边错位 / 被夹边到地图边缘的落点，改为落在出口正内侧一格",
    "原有可正常走出的入口（含全部店铺、城镇门口与多数城门）保持不动；襄阳、桂阳等入口剧情事件不受影响照常触发",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;