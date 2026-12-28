/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.85",
  title: "全场景底图静态路人清理，补全为可走动的动态 NPC",
  items: [
    "冀州、荆州、青州、洛阳、新野、襄阳、长沙、汉中、成都、长安等 48 个场景的底图静态小人全部擦净，动态 NPC 走开后不再残留原初始位静态贴图",
    "原烘焙路人按原站位与外观补全为 122 名可走动、会播放行走帧并正常着色的动态 NPC，不再出现未着色剪影与静止不动的路人",
    "修复 16 个此前漏检的粉衣女子静态贴图（襄阳、南安、成都、鲁城、安定、天水等），底图不留残影",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;