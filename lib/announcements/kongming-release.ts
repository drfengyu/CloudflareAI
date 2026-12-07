/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.15",
  title: "诸葛孔明传 v0.108.15 更新：渡口船只显隐与坐船演出",
  items: [
    "渡口的船改回场景里那条原版船 NPC：只按章节、显示条件与初始隐藏判定，未解锁的渡口不再冒船，陆地上也不会再停一条船",
    "坐船演出改为移动这条船 NPC：队伍全程隐藏、镜头跟船，靠岸后按原版落在最后一个航点，不再额外叠一只精灵",
    "独立船精灵只在本身有船的水路场景显示；拿到郑玄的信后渡口才出现泊船，走上去即可起航、渡海并进入第二章",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
