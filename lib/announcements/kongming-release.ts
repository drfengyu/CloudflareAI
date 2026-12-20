/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.24",
  title: "诸葛孔明传 v0.108.24 更新：冀州东南村底图静态小人清理",
  items: [
    "冀州东南村底图烘焙的 5 处未着色静止小人清掉：含此前漏掉的西南角绿衣人，逐框放大确认地面纹理干净、屋顶草木未动",
    "冀州上一版误擦的两处坛子按原版底图复原",
    "其余城镇的同相位回填在台阶、水岸、石砖上会拖色，本轮不上线并全部回退原版底图，后续按非重复地面算法逐镇处理",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;