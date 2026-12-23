/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.44",
  title: "诸葛孔明传 v0.108.44 更新：修复刘表病危宫殿事件与伊籍密道报信",
  items: [
    "移除按出战武将名隐藏事件的错误规则：第四章荆州宫殿刘表 / 刘备 / 蔡瑁与第三章三顾茅庐等含主角名的 32 个剧情事件恢复正常显示与触发",
    "补回荆州宫殿 `22 伊籍事件开关` 与襄阳山洞 `16009SO` 两个缺失的 when=1 触发器，离开刘表处即可触发伊籍密道报信",
    "when=0 自动剧情在旗标更新后重新检查，伊籍报信等过场在开关触发后自动出现",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;