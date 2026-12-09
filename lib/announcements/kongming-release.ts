/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.22",
  title: "诸葛孔明传 v0.108.22 更新：战斗剧情脚本与白马坡斩颜良诛文丑",
  items: [
    "战斗内剧情按原版 BattleConditionType 接上：Start / TurnStart / TurnEnd / End 四个时机执行原版脚本，不再只播开场「××出现了」",
    "白马坡斩颜良：第 1 回合末刘备「此人甚为勇猛，难以抵挡。若不撤退，会全军覆没。撤！」并强制撤出战场，不再全灭回标题",
    "斩文丑：开战即文丑两句台词，第 2 回合刘备「文丑和颜良一样也被斩于马下了。守不住了！快撤退！」",
    "剧情战后按原版 ChangeScene(2) 回冀州门前（同场景传送），Rest(0,false,true) 全队复活满血，关羽阵亡也能站起来",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
