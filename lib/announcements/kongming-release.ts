/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.17",
  title: "诸葛孔明传 v0.108.17 更新：敌方阵形同步错位",
  items: [
    "敌方阵形接上原版 BattleData.formation：五个站位不再排成一列，Front 朝中间、Back 贴最右，与我方左右镜像对称",
    "战斗血条加长到屏幕一半，名字与兵力缩成一行小字压在血条上方，武将 sprite 移到血条正下方，我方贴最左、敌方贴最右",
    "武将按原版阵形世界坐标错位：散开阵全员同一列，冲方阵、八卦阵等前后交错，血条与特效一起跟随偏移",
    "室内与城镇底图去掉原版 Shadow 投影层重新渲染，柜台、货架、瓶罐等实体装饰与前景层全部保留",
    "修正 1 级武将打完仗经验不涨、无法升级；存档按登录账号隔离，旧版共用存档首次进入时迁移给当前账号",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
