/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.8",
  title: "诸葛孔明传 v0.108.8 更新：军师体系与阵形人数门槛",
  items: [
    "军帐「部将」页按 J 任命 / 卸任军师（智力不足 160 者不可任），页头显示军师与剩余 SP",
    "SP 上限改按军师智力折算（MaxMp × 智力 / 255），任命、卸任、升级、休息都按折算后的上限结算",
    "未设军师或军师战死时谋略不可用；军帐计策页与战场谋略列表改列军师的计策",
    "存活不满 5 人时只准用默认阵形「散开阵」，其余阵形提示「当前队伍人数不足」",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
