/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.21",
  title: "诸葛孔明传 v0.108.21 更新：全章节 NPC 配色、动作与对话判定",
  items: [
    "NPC 衣着颜色按原版 NPC.Palette（characterData.modelPalette ?? palette）还原：此前只按人物名查调色板，路人 / 兵士 / 门卫没名字就不染色、显示成黑白剪影",
    "NPC 位置、漫步参数、配色与显示名扩到全章节 0–171，第一至第八章与 40 以后关卡的 NPC 都能正常出场与走动",
    "交互贴回原版：先开脚下格的宝箱，再只对正前方一格、且没在走的 NPC 按 J 交谈",
    "静态 NPC 不再原地抖帧，朝向取原版 SpriteRenderer 那一帧，袁绍这类摆设不再一律朝下",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
