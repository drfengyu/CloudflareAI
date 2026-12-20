/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.23",
  title: "诸葛孔明传 v0.108.23 更新：神秘将军锁定颜良文丑与冀州底图清理",
  items: [
    "神秘将军优先攻击贴回原版：BattleCharacterData.attackTargets 命中存活目标即锁定，白马坡两场「神秘将军」分别先打颜良、再打文丑，不再随机挑人",
    "敌方优先目标的读取补进导出与数据：「2-神秘将军」「2-神秘将军诛文丑」的 attackTargets（颜良 132 / 文丑 131）写入 enemyStats，前端敌方普攻按列表取第一个存活者",
    "冀州底图烘焙的未着色静止小人清掉 7 处：按同相位地面纹理回填，屋顶、招牌与水岸线未动",
    "其余城镇的自动批量擦除会误伤屋顶、帐篷与灌木，已全部回退，改为逐镇人工框定后再启用",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;