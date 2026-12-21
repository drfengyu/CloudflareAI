/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.30",
  title: "诸葛孔明传 v0.108.30 更新：荥阳关旧档旗标自愈与王植战门控",
  items: [
    "修复仍在荥阳关 / 荥阳小屋的旧存档卡关：自动清除 v0.108.28 及以前使用胡班家书时提前写入的 12057 旗标，荥阳小屋王植 NPC 恢复显示并可正常触发",
    "荥阳小屋王植战事件增加 12056 前置门控：使用胡班家书完成 12056 后才出现「武将」王植战，避免未拿家书提前开战或进屋后卡住",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;