/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.79",
  title: "修复半熟英雄月末庆典三选一洗牌后选将无反应 / 卡死：放弃可用、满员折算赏金、提示不再被弹窗遮挡",
  items: [
    "半熟英雄月末庆典三选一修复：洗牌停稳后可正常点击选将；「放弃这次招揽」不再报「没有这位候选」；各城驻守满 5 将时选中武将会结算并折算留赠赏金 +60 半熟币（不超编入队），并展示真实立绘与结果；选将提示浮层移到庆典弹窗之上不再看似无反应",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;