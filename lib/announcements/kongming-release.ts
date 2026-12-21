/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.31",
  title: "诸葛孔明传 v0.108.31 更新：招募池与概率改版、兵力修复与稀有度评级",
  items: [
    "修复常驻招募武将兵力只有 1：无 hpLevel / fixedHp 的敌将与杂兵招募后改按等级与武智保底计算兵力，旧档已招募的 1 兵武将读档自动恢复",
    "常驻招募池只收原版武力或智力 ≤ 255×80%（204）的常规敌我武将，并纳入兵士 / 山贼 / 海贼 / 盗贼 / 蛇 / 黄巾贼等杂兵",
    "军帐「部将」页与队列 / 抽卡结果新增稀有度评级 Ultra / SSR / SR / R / A / B（按原版基础属性武智取高评定）",
    "常驻招募概率改为武将 48%（5★ 1% / 4★ 2% / 3★ 5% / 2★ 10% / 1★ 30%）、元神 52% 按稀有度阶梯递减，累计 300 抽必出 SSR 或 Ultra 武将",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;