/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.13",
  title: "诸葛孔明传 v0.108.13 更新：版本补偿改为自动发放",
  items: [
    "版本更新补偿改为自动发放：登录任意控制台页面即补一封本版站内信，不再需要管理员点按钮",
    "每日定时任务全量补齐长期不登录的账号；活动未开启时自动跳过，开启后下一轮补发",
    "同一版本只发一次（按版本号占发放位），升版才会重新发；后台按钮保留，用于立即全量补齐",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
