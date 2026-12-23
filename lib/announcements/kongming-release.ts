/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.40",
  title: "诸葛孔明传 v0.108.40 更新：修复新野桥梁与第三章新野剧情",
  items: [
    "修复世界地图桥面被水面碰撞堵住：荆州可正常过桥前往新野，19 格桥面恢复通行",
    "新野入口按章节进入对应阶段场景：第三、四章进入新野建成初期，第五章进入新野建成后期，第六章起进入新野城",
    "修复新野出城刘琦报信事件（13006）条件错误，出城自动对话并解锁后续回荆州剧情",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;