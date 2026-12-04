/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.6",
  title: "诸葛孔明传 v0.108.6 更新：谋略点按原版随等级成长，变阵消耗 SP",
  items: [
    "谋略点（SP）按原版每级 +4.5 成长、封顶 255：1 级 10、10 级 50、30 级 140，旧存档读入自动补齐上限",
    "换阵消耗该阵的 SP（散开免费，鹤翼 / 鱼鳞 / 白马 8，冲方 12，一字 / 锋箭 16，背水 24，静寂 32，八卦 45），SP 不足时阵形卡变灰并提示缺口",
    "升级只按比例抬当前 SP、不回满，住宿 / 野营帐 / 剧情歇息照旧回满",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
