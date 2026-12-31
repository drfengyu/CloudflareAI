/**
 * 黄巾起义 · 乱世浮沉（限时活动真剧情线）—— 纯规则模块。
 *
 * 这个文件不依赖 React / 浏览器：
 * - 四个身份的初始属性区间、天赋、初始物品、专属序幕
 * - B 级主角随机生成（武力/智力 < 100，总和 150–235）
 * - 位阶（布衣→丞相，共 48 职阶）与每章主档奖励
 * - 剧情线「部—章」长线目录（五部十八回，可继续往后追加）
 * - 战役存档 `ytCampaign` 的创建与规范化
 *
 * 战役态复用主存档顶层字段（队伍/军功/旗标/场景等），主档可变字段在进入时冻结进
 * `parked`，退出时写回；战役内断点存在 `snapshot`。这里只负责这些数据的形状与纯函数。
 */

export type YtIdentityId = "xiangyong" | "liumin" | "daotong" | "youxia";
export const YT_RANK_IDS = [
  "buyi", "shizhang", "tunzhang", "bairen", "junma", "xiaowei",
  "zhonglang", "bijiangjun", "pianjiangjun", "yamenjiangjun",
  "dangkou", "taokou", "polu", "pinglu", "zhenglu",
  "zhenjun", "fujun", "fuguo", "anguo", "junshi",
  "zhendong", "zhennan", "zhenxi", "zhenbei",
  "zhengdong", "zhengnan", "zhengxi", "zhengbei",
  "qianjiangjun", "houjiangjun", "zuojiangjun", "youjiangjun",
  "weijiangjun", "piaoji", "cheji", "dajiangjun",
  "dasima", "taiwei", "situ", "sikong",
  "shangshuling", "yushidafu", "shizhong", "guanglu",
  "zhijinwu", "dahonglu", "shaofu", "chengxiang",
] as const;
export type YtRankId = (typeof YT_RANK_IDS)[number];
export type YtChapterId = "p0" | "c1" | "c2" | "c3" | "c4" | "c5" | "done";
export type YtGradeId = "B" | "A" | "S" | "SS" | "SSS";

export interface YtPortraitOption {
  /** 头像（faces/<profile>.png）与对应战场/野外贴图模型（units_field/<model>.png） */
  profile: string;
  model: string;
}

export interface YtIdentityDef {
  id: YtIdentityId;
  name: string;
  title: string;
  origin: string;
  /** 开场白（面板/身份卡展示） */
  intro: string;
  ranges: { str: [number, number]; ler: [number, number]; spd: [number, number] };
  talent: { name: string; desc: string };
  items: string[];
  startScene: number;
  startTag: string;
  prologueScene?: number;
  prologueHint: string;
  portraits: YtPortraitOption[];
  /** 主角初始计策池（按 exp 表等级解锁） */
  skills: string[];
}

export const YT_IDENTITIES: YtIdentityDef[] = [
  {
    id: "xiangyong",
    name: "涿郡乡勇",
    title: "楼桑村守夜的少年",
    origin: "涿郡 · 楼桑村",
    intro: "世道不太平，你替村里守了三年夜。黄巾的消息传来那天，你第一次摸到了刀柄。",
    ranges: { str: [72, 96], ler: [35, 68], spd: [50, 78] },
    talent: { name: "守土", desc: "为护乡里而战：战斗中受到的伤害 -5%。" },
    items: ["短刀", "布衣", "赤心丹"],
    startScene: 910,
    startTag: "start",
    prologueHint: "楼桑村 · 直接入世",
    portraits: [
      { profile: "梁刚", model: "63" },
      { profile: "孔秀", model: "66" },
      { profile: "路昭", model: "45" },
      { profile: "韩玄", model: "37" },
    ],
    skills: ["炼火计", "赤心计", "水途计", "落木计", "嘲骂计", "落石计", "心乱计", "铜仙计"],
  },
  {
    id: "liumin",
    name: "颍川流民",
    title: "被裹挟的逃荒人",
    origin: "颍川 · 长社",
    intro: "你被裹进了波才的大营，替黄巾背了三个月的粮。今夜营门换岗，你决定不再等死。",
    ranges: { str: [55, 85], ler: [50, 84], spd: [55, 85] },
    talent: { name: "识途", desc: "走南闯北的脚力：战斗胜利后全队存活武将回复 5% 兵力。" },
    items: ["木棍", "破布衣", "伤药"],
    startScene: 901,
    startTag: "start",
    prologueScene: 901,
    prologueHint: "长社流民营 · 趁夜逃营",
    portraits: [
      { profile: "蔡中", model: "66" },
      { profile: "蔡和", model: "59" },
      { profile: "韩福", model: "70" },
    ],
    skills: ["炼火计", "赤心计", "水途计", "嘲骂计", "杀毒计", "落石计"],
  },
  {
    id: "daotong",
    name: "巨鹿道童",
    title: "捧符水的少年",
    origin: "巨鹿 · 广宗道坛",
    intro: "大贤良师说，符水能救人。你捧着它走了三百里，却看见另一群人在烧别人的房子。",
    ranges: { str: [30, 62], ler: [72, 97], spd: [45, 75] },
    talent: { name: "符水", desc: "深谙符水之术：计策消耗的 SP 降低 15%。" },
    items: ["桃木剑", "道袍", "符水"],
    startScene: 902,
    startTag: "start",
    prologueScene: 902,
    prologueHint: "巨鹿道坛 · 奉命送符水",
    portraits: [
      { profile: "张宝", model: "69" },
      { profile: "蔡和", model: "67" },
      { profile: "黄邵", model: "5A" },
    ],
    skills: ["炼火计", "赤心计", "水途计", "落木计", "嘲骂计", "心乱计", "铜仙计"],
  },
  {
    id: "youxia",
    name: "洛阳游侠",
    title: "北寺门外的浪客",
    origin: "洛阳 · 北寺门",
    intro: "你见过马元义在洛阳街市上撒下金银，也见过他被官兵拖出北寺门。然后，有人指向了你。",
    ranges: { str: [52, 82], ler: [45, 78], spd: [70, 97] },
    talent: { name: "轻身", desc: "身法轻捷：战斗中速度 +5%。" },
    items: ["环首刀", "皮甲", "酒"],
    startScene: 903,
    startTag: "start",
    prologueScene: 903,
    prologueHint: "洛阳北寺门 · 祸起街市",
    portraits: [
      { profile: "胡子法爷", model: "66" },
      { profile: "雷薄", model: "3F" },
      { profile: "黄邵", model: "5A" },
    ],
    skills: ["炼火计", "赤心计", "水途计", "嘲骂计", "落石计", "心乱计"],
  },
];

export const YT_IDENTITY_MAP: Record<YtIdentityId, YtIdentityDef> = Object.fromEntries(
  YT_IDENTITIES.map((identity) => [identity.id, identity]),
) as Record<YtIdentityId, YtIdentityDef>;

export interface YtRankDef {
  id: YtRankId;
  name: string;
  /** 主角武力/智力/速度各 +N（随位阶固化进主角武将数据） */
  bonus: number;
  /** 职位评级门槛：该武将对敌方造成最后一击的累计击杀数。 */
  killsRequired: number;
  desc: string;
  /** 职位特权（战役内生效）：胜利金/经验加成、全队攻防加成、战后存活回血比例（0–1） */
  victoryGoldPct: number;
  victoryExpPct: number;
  partyAtkPct: number;
  partyDefPct: number;
  postHealPct: number;
  /** 面板上展示的特权摘要 */
  privilege: string;
}

const YT_RANK_EARLY: { id: YtRankId; name: string; kills: number; bonus: number; gold: number; exp: number; atk: number; def: number; heal: number; desc: string; privilege: string }[] = [
  {
    id: "buyi", name: "布衣", kills: 0, bonus: 0, gold: 0, exp: 0, atk: 0, def: 0, heal: 0,
    desc: "无名小卒，凭一腔血性入世。",
    privilege: "尚无职位特权；累计对敌最后一击 6 次晋升什长。",
  },
  {
    id: "shizhang", name: "什长", kills: 6, bonus: 2, gold: 10, exp: 10, atk: 0, def: 0, heal: 0,
    desc: "领十人，全属性 +2，开始有人喊你的名字。",
    privilege: "什长军饷：战斗胜利金 +10%、经验 +10%。",
  },
  {
    id: "tunzhang", name: "屯长", kills: 18, bonus: 4, gold: 20, exp: 20, atk: 0, def: 0, heal: 0.05,
    desc: "领一屯，全属性 +4。",
    privilege: "屯长军饷：胜利金/经验 +20%，战后全队存活武将回复 5% 兵力。",
  },
  {
    id: "bairen", name: "百人将", kills: 36, bonus: 7, gold: 30, exp: 30, atk: 3, def: 0, heal: 0.05,
    desc: "领百人，全属性 +7。",
    privilege: "百人将号令：胜利金/经验 +30%，全队攻击 +3%，战后回复 5% 兵力。",
  },
  {
    id: "junma", name: "军司马", kills: 60, bonus: 10, gold: 40, exp: 40, atk: 6, def: 6, heal: 0.08,
    desc: "领一部，全属性 +10。",
    privilege: "军司马军令：胜利金/经验 +40%，全队攻防 +6%，战后回复 8% 兵力。",
  },
  {
    id: "xiaowei", name: "校尉", kills: 90, bonus: 14, gold: 60, exp: 60, atk: 10, def: 10, heal: 0.1,
    desc: "独当一面，全属性 +14。",
    privilege: "校尉威仪：胜利金/经验 +60%，全队攻防 +10%，战后回复 10% 兵力。",
  },
];

/** 校尉之后的 42 级职阶，直至丞相：门槛逐级递增，满足长线活动 48 职阶的成长目标。 */
const YT_RANK_LADDER: { id: YtRankId; name: string }[] = [
  { id: "zhonglang", name: "中郎将" },
  { id: "bijiangjun", name: "裨将军" },
  { id: "pianjiangjun", name: "偏将军" },
  { id: "yamenjiangjun", name: "牙门将军" },
  { id: "dangkou", name: "荡寇将军" },
  { id: "taokou", name: "讨寇将军" },
  { id: "polu", name: "破虏将军" },
  { id: "pinglu", name: "平虏将军" },
  { id: "zhenglu", name: "征虏将军" },
  { id: "zhenjun", name: "镇军将军" },
  { id: "fujun", name: "抚军将军" },
  { id: "fuguo", name: "辅国将军" },
  { id: "anguo", name: "安国将军" },
  { id: "junshi", name: "军师将军" },
  { id: "zhendong", name: "镇东将军" },
  { id: "zhennan", name: "镇南将军" },
  { id: "zhenxi", name: "镇西将军" },
  { id: "zhenbei", name: "镇北将军" },
  { id: "zhengdong", name: "征东将军" },
  { id: "zhengnan", name: "征南将军" },
  { id: "zhengxi", name: "征西将军" },
  { id: "zhengbei", name: "征北将军" },
  { id: "qianjiangjun", name: "前将军" },
  { id: "houjiangjun", name: "后将军" },
  { id: "zuojiangjun", name: "左将军" },
  { id: "youjiangjun", name: "右将军" },
  { id: "weijiangjun", name: "卫将军" },
  { id: "piaoji", name: "骠骑将军" },
  { id: "cheji", name: "车骑将军" },
  { id: "dajiangjun", name: "大将军" },
  { id: "dasima", name: "大司马" },
  { id: "taiwei", name: "太尉" },
  { id: "situ", name: "司徒" },
  { id: "sikong", name: "司空" },
  { id: "shangshuling", name: "尚书令" },
  { id: "yushidafu", name: "御史大夫" },
  { id: "shizhong", name: "侍中" },
  { id: "guanglu", name: "光禄大夫" },
  { id: "zhijinwu", name: "执金吾" },
  { id: "dahonglu", name: "大鸿胪" },
  { id: "shaofu", name: "少府" },
  { id: "chengxiang", name: "丞相" },
];

function ytRankLadderKills(index: number): number {
  let kills = 90;
  for (let i = 6; i <= index; i++) {
    kills += i <= 12 ? 30 : i <= 20 ? 35 : i <= 30 ? 40 : i <= 40 ? 45 : 50;
  }
  return kills;
}

export const YT_RANKS: YtRankDef[] = [
  ...YT_RANK_EARLY.map((r) => ({
    id: r.id,
    name: r.name,
    bonus: r.bonus,
    killsRequired: r.kills,
    desc: r.desc,
    victoryGoldPct: r.gold,
    victoryExpPct: r.exp,
    partyAtkPct: r.atk,
    partyDefPct: r.def,
    postHealPct: r.heal,
    privilege: r.privilege,
  })),
  ...YT_RANK_LADDER.map((row, offset) => {
    const index = YT_RANK_EARLY.length + offset;
    const kills = ytRankLadderKills(index);
    const bonus = Math.round(14 + (index - 5) * 1.6);
    const gold = Math.min(180, 60 + (index - 5) * 3);
    const atk = Math.min(30, 10 + Math.floor((index - 5) * 0.6));
    const def = Math.min(25, 10 + Math.floor((index - 5) * 0.45));
    const heal = Math.min(0.25, 0.1 + (index - 5) * 0.004);
    const healPct = Math.round(heal * 100);
    const top = index === YT_RANK_IDS.length - 1;
    return {
      id: row.id,
      name: row.name,
      bonus,
      killsRequired: kills,
      desc: top
        ? `位极人臣，百官之首：全属性 +${bonus}，累计最后一击 ${kills} 次。`
        : `累积对敌最后一击 ${kills} 次晋升${row.name}；主角武力/智力/速度各 +${bonus}。`,
      victoryGoldPct: gold,
      victoryExpPct: gold,
      partyAtkPct: atk,
      partyDefPct: def,
      postHealPct: heal,
      privilege: `${row.name}${top ? "辅政" : "军令"}：胜利金/经验 +${gold}%，全队攻 +${atk}% / 防 +${def}%，战后回复 ${healPct}% 兵力。`,
    };
  }),
];

export function ytRankIndex(rank: YtRankId | string | undefined): number {
  const i = YT_RANKS.findIndex((r) => r.id === rank);
  return i < 0 ? 0 : i;
}

export function ytRankOf(rank: YtRankId | string | undefined): YtRankDef {
  return YT_RANKS[ytRankIndex(rank)];
}

/** 职位只按该武将对敌方造成最后一击的累计击杀数评级（所有上阵武将通用）。 */
export function ytRankForKills(kills: number | undefined): YtRankId {
  const n = Math.max(0, Math.floor(Number(kills) || 0));
  let out = YT_RANKS[0].id;
  for (const r of YT_RANKS) {
    if (n >= r.killsRequired) out = r.id;
  }
  return out;
}

/** 距离下一职位还差多少击杀；已到顶则返回 null。 */
export function ytKillsToNextRank(kills: number | undefined): { next: YtRankDef; need: number } | null {
  const n = Math.max(0, Math.floor(Number(kills) || 0));
  for (const r of YT_RANKS) {
    if (n < r.killsRequired) return { next: r, need: r.killsRequired - n };
  }
  return null;
}

/**
 * 同一职位同时只能由一名武将担任：按击杀数从高到低依次落位，
 * 已被更高击杀者占用的职位向下顺延（最低为「布衣」，布衣不限人数）。
 * 返回 member.key → 实际担任的职位。
 */
export function ytUniqueRanksFor(
  members: { key: string; kills?: number }[],
): Record<string, YtRankId> {
  const entries = members.map((m, idx) => {
    const kills = Math.max(0, Math.floor(Number(m.kills) || 0));
    return { key: m.key, idx, kills, eligible: ytRankIndex(ytRankForKills(kills)) };
  }).sort((a, b) => b.eligible - a.eligible || b.kills - a.kills || a.idx - b.idx);
  const taken = new Set<number>();
  const out: Record<string, YtRankId> = {};
  for (const e of entries) {
    let r = e.eligible;
    while (r > 0 && taken.has(r)) r -= 1;
    if (r > 0) taken.add(r);
    out[e.key] = YT_RANKS[r].id;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 主角评级与升阶（B → A → S → SS → SSS）                              */
/* ------------------------------------------------------------------ */

export interface YtGradeReq {
  chapter: YtChapterId;
  rank: YtRankId;
  level: number;
  shards: number;
  items: { name: string; count: number }[];
}

export interface YtGradeDef {
  id: YtGradeId;
  name: string;
  /** 主角武力/智力/速度各 +N */
  statBonus: number;
  atkBonus: number;
  defBonus: number;
  desc: string;
  /** 升到“下一评级”的所需条件（最高评级为 null） */
  nextReq: YtGradeReq | null;
  nextLabel: string;
}

export const YT_GRADES: YtGradeDef[] = [
  {
    id: "B", name: "B · 凡才", statBonus: 0, atkBonus: 0, defBonus: 0,
    desc: "乱世里的无名之辈，属性随机但仍有成长余地。",
    nextReq: { chapter: "c1", rank: "shizhang", level: 5, shards: 10, items: [{ name: "赤心丹", count: 5 }, { name: "伤药", count: 3 }] },
    nextLabel: "A · 良将",
  },
  {
    id: "A", name: "A · 良将", statBonus: 5, atkBonus: 2, defBonus: 2,
    desc: "初露锋芒：武力/智力/速度各 +5，攻防 +2。",
    nextReq: { chapter: "c2", rank: "tunzhang", level: 10, shards: 20, items: [{ name: "银仙丹", count: 3 }, { name: "金仙丹", count: 1 }] },
    nextLabel: "S · 名将",
  },
  {
    id: "S", name: "S · 名将", statBonus: 12, atkBonus: 5, defBonus: 4,
    desc: "名动一方：武力/智力/速度各 +12，攻防 +5/+4。",
    nextReq: { chapter: "c4", rank: "junma", level: 18, shards: 40, items: [{ name: "智复丹", count: 3 }, { name: "金仙丹", count: 3 }] },
    nextLabel: "SS · 虎将",
  },
  {
    id: "SS", name: "SS · 虎将", statBonus: 22, atkBonus: 8, defBonus: 6,
    desc: "虎臣之姿：武力/智力/速度各 +22，攻防 +8/+6。",
    nextReq: { chapter: "c5", rank: "xiaowei", level: 25, shards: 80, items: [{ name: "招魂丹", count: 5 }, { name: "金仙丹", count: 5 }] },
    nextLabel: "SSS · 无双",
  },
  {
    id: "SSS", name: "SSS · 无双", statBonus: 36, atkBonus: 12, defBonus: 10,
    desc: "举世无双：武力/智力/速度各 +36，攻防 +12/+10。",
    nextReq: null,
    nextLabel: "",
  },
];

export function ytGradeIndex(grade: YtGradeId | string | undefined): number {
  const i = YT_GRADES.findIndex((g) => g.id === grade);
  return i < 0 ? 0 : i;
}

export function ytGradeOf(grade: YtGradeId | string | undefined): YtGradeDef {
  return YT_GRADES[ytGradeIndex(grade)];
}

export interface YtGradeCondition {
  key: "chapter" | "rank" | "level" | "shards" | "item";
  label: string;
  ok: boolean;
}

export interface YtGradeStatus {
  current: YtGradeDef;
  next: YtGradeDef | null;
  req: YtGradeReq | null;
  ready: boolean;
  conditions: YtGradeCondition[];
}

/** 按当前战役进度 / 主角等级 / 队伍道具数量，评出评级升阶各项条件是否达标。 */
export function ytGradeStatus(
  state: Pick<YtCampaignState, "grade" | "chapterRewards" | "rank" | "heroShards">,
  heroLevel: number,
  itemCounts: Record<string, number>,
): YtGradeStatus {
  const current = ytGradeOf(state.grade);
  const nextIdx = ytGradeIndex(current.id) + 1;
  const next = YT_GRADES[nextIdx] ?? null;
  const req = current.nextReq;
  if (!next || !req) return { current, next: null, req: null, ready: false, conditions: [] };
  const chLabel = YT_CHAPTER_MAP[req.chapter]?.label ?? req.chapter;
  const rankName = ytRankOf(req.rank).name;
  const conditions: YtGradeCondition[] = [
    { key: "chapter", label: `完成${chLabel}「${YT_CHAPTER_MAP[req.chapter]?.title ?? req.chapter}」`, ok: state.chapterRewards.includes(req.chapter) },
    { key: "rank", label: `职位达到「${rankName}」`, ok: ytRankIndex(state.rank) >= ytRankIndex(req.rank) },
    { key: "level", label: `主角等级达到 Lv.${req.level}（当前 Lv.${heroLevel}）`, ok: heroLevel >= req.level },
    { key: "shards", label: `主角碎片 ×${req.shards}（当前 ${state.heroShards ?? 0}）`, ok: (state.heroShards ?? 0) >= req.shards },
    ...req.items.map((it) => ({
      key: "item" as const,
      label: `${it.name} ×${it.count}（当前 ${itemCounts[it.name] ?? 0}）`,
      ok: (itemCounts[it.name] ?? 0) >= it.count,
    })),
  ];
  return { current, next, req, ready: conditions.every((c) => c.ok), conditions };
}

/** 战斗胜利掉落主角碎片的概率与数量；章节首领（程远志/邓茂/波才/彭脱/张宝/张梁/张角/龚都）保底 2 片。 */
export const YT_HERO_SHARD_DROP_CHANCE = 0.45;
export function rollYtHeroShardDrop(battleName: string | undefined, rng: () => number = Math.random): number {
  const boss = /程远志|邓茂|波才|彭脱|张宝|张梁|张角|龚都|刘辟|唐周|卜己|大祭酒|梁仲宁|黄邵|张牛角|张曼成|管亥/.test(battleName ?? "");
  if (boss) return 2;
  return rng() < YT_HERO_SHARD_DROP_CHANCE ? 1 : 0;
}

export interface YtChapterDef {
  id: YtChapterId;
  arc: number;
  /** 面板/章回卡上的短标题 */
  label: string;
  title: string;
  subtitle: string;
  desc: string;
  status: "open" | "soon";
  /** 完成该章后晋升的位阶 */
  rankAfter: YtRankId;
  /** 完成该章时写给主档的金与道具 */
  mainReward?: { money: number; items?: { name: string; count: number }[] };
  /** 战役内通关奖励（军功） */
  meritReward: number;
}

export const YT_CHAPTERS: YtChapterDef[] = [
  {
    id: "p0",
    arc: 1,
    label: "序幕",
    title: "序幕 · 乱世浮沉",
    subtitle: "中平元年 · 涿郡楼桑村",
    desc: "黄巾起事的消息传到边郡。你从自己的处境入世，流落涿郡楼桑村，在村口打退一队黄巾游骑，遇见正在招募乡勇的刘关张。",
    status: "open",
    rankAfter: "buyi",
    mainReward: { money: 30, items: [{ name: "赤心丹", count: 1 }] },
    meritReward: 60,
  },
  {
    id: "c1",
    arc: 1,
    label: "第一章",
    title: "第一回 · 涿郡初阵",
    subtitle: "中平元年 · 涿郡官道 → 黄巾前哨",
    desc: "随义勇队沿官道北上。救下乡勇赵大牛，摸掉黄巾前哨的哨探，与张飞一同踹营，阵斩程远志、邓茂。",
    status: "open",
    rankAfter: "shizhang",
    mainReward: { money: 50, items: [{ name: "赤心丹", count: 1 }] },
    meritReward: 200,
  },
  {
    id: "c2",
    arc: 1,
    label: "第二章",
    title: "第二回 · 颍川狼烟",
    subtitle: "中平元年 · 颍川长社",
    desc: "南下颍川增援皇甫嵩。先穿长社营外岗哨，与何仪里应外合，夜袭波才大营，阵破波才、彭脱的中军帐。",
    status: "open",
    rankAfter: "tunzhang",
    mainReward: { money: 100, items: [{ name: "银仙丹", count: 1 }] },
    meritReward: 300,
  },
  {
    id: "c3",
    arc: 1,
    label: "第三章",
    title: "第三回 · 阳城妖术",
    subtitle: "中平元年 · 阳城",
    desc: "张宝以妖术拒守阳城。收留刘辟，沿阳城古道直抵妖坛，破开符兵妖阵，与张宝决死一战。",
    status: "open",
    rankAfter: "bairen",
    mainReward: { money: 120, items: [{ name: "智复丹", count: 1 }] },
    meritReward: 400,
  },
  {
    id: "c4",
    arc: 1,
    label: "第四章",
    title: "第四回 · 广宗落日",
    subtitle: "中平元年秋 · 广宗",
    desc: "先破广宗祭坛的张梁，再入大贤良师帐战病躯张角。黄巾覆灭，大贤良师死于秋风里。",
    status: "open",
    rankAfter: "junma",
    mainReward: { money: 150, items: [{ name: "招魂丹", count: 1 }] },
    meritReward: 500,
  },
  {
    id: "c5",
    arc: 1,
    label: "第五章",
    title: "第五回 · 余烬与新月",
    subtitle: "中平二年 · 宛城",
    desc: "宛城余部，纳降或拒降。穿过宛城外城，入府衙与龚都了结最后一战，乱世的第一缕余烬就此落定。",
    status: "open",
    rankAfter: "xiaowei",
    mainReward: {
      money: 350,
      items: [
        { name: "金仙丹", count: 1 },
        { name: "招魂丹", count: 2 },
        { name: "银仙丹", count: 2 },
      ],
    },
    meritReward: 800,
  },
];

export const YT_CHAPTER_MAP: Record<string, YtChapterDef> = Object.fromEntries(
  YT_CHAPTERS.map((c) => [c.id, c]),
);

export interface YtArcDef {
  id: number;
  name: string;
  era: string;
  desc: string;
  chapters: number;
  unlocked: boolean;
}

/** 长线剧情周期：五部十八回，后续连载按表追加（存档只记章 id）。 */
export const YT_ARCS: YtArcDef[] = [
  {
    id: 1,
    name: "第一部 · 黄巾起义",
    era: "184–185",
    desc: "乱世浮沉：从楼桑村的无名布衣，到宛城余烬里活着走出的丞相。",
    chapters: 5,
    unlocked: true,
  },
  {
    id: 2,
    name: "第二部 · 十常侍之乱",
    era: "189",
    desc: "帝京倾覆：河东募兵、洛阳宫变、董卓入京。",
    chapters: 3,
    unlocked: false,
  },
  {
    id: 3,
    name: "第三部 · 讨董联盟",
    era: "190",
    desc: "虎牢烽烟：酸枣会盟、虎牢关、荥阳溃败。",
    chapters: 3,
    unlocked: false,
  },
  {
    id: 4,
    name: "第四部 · 逐鹿中原",
    era: "191–196",
    desc: "寄身徐沛：北海救孔融、徐州牧、小沛困守、辕门射戟。",
    chapters: 4,
    unlocked: false,
  },
  {
    id: 5,
    name: "第五部 · 官渡烽火",
    era: "200",
    desc: "河北定鼎：白马延津、乌巢夜火、河北归心。",
    chapters: 3,
    unlocked: false,
  },
];

export const YT_CHAPTER_ORDER: YtChapterId[] = ["p0", "c1", "c2", "c3", "c4", "c5"];

export function ytNextChapter(id: YtChapterId): YtChapterId {
  const i = YT_CHAPTER_ORDER.indexOf(id);
  if (i < 0 || i >= YT_CHAPTER_ORDER.length - 1) return "done";
  return YT_CHAPTER_ORDER[i + 1];
}

export function ytChapterOpen(id: string | undefined): boolean {
  return !!id && YT_CHAPTER_MAP[id]?.status === "open";
}

/** 已开放章节的最后一个（第一期 = c1）。 */
export const YT_LAST_OPEN_CHAPTER: YtChapterId = (() => {
  let last: YtChapterId = "p0";
  for (const c of YT_CHAPTERS) if (c.status === "open") last = c.id;
  return last;
})();

/* ------------------------------------------------------------------ */
/* 主角随机生成（B 级）                                                */
/* ------------------------------------------------------------------ */

const YT_SURNAMES = [
  "周", "李", "陈", "孙", "吴", "郑", "冯", "褚", "卫", "蒋", "沈", "杨", "朱", "秦", "许", "严", "华", "金", "魏", "陶",
];
const YT_GIVEN_NAMES = [
  "承", "阿季", "石头", "小满", "长顺", "大勇", "铁生", "水生", "春生", "阿青", "南山", "平安", "来福", "有田", "小乙", "大川", "阿林", "守义", "念祖", "拴住",
];

function ytRandInt(min: number, max: number, rng: () => number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function ytClamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function ytRollStats(identity: YtIdentityDef, rng: () => number): [number, number, number] {
  let str = ytRandInt(identity.ranges.str[0], identity.ranges.str[1], rng);
  let ler = ytRandInt(identity.ranges.ler[0], identity.ranges.ler[1], rng);
  let spd = ytRandInt(identity.ranges.spd[0], identity.ranges.spd[1], rng);
  // B 级硬约束：武力、智力都 < 100
  str = Math.min(str, 99);
  ler = Math.min(ler, 99);
  spd = Math.min(spd, 99);
  // 总和收敛到 150–235：高了先削速度再削武力/智力；低了先加速度再补。
  let sum = str + ler + spd;
  while (sum > 235) {
    if (spd > identity.ranges.spd[0]) { spd -= 1; sum -= 1; }
    else if (str > identity.ranges.str[0]) { str -= 1; sum -= 1; }
    else if (ler > identity.ranges.ler[0]) { ler -= 1; sum -= 1; }
    else break;
  }
  sum = str + ler + spd;
  while (sum < 150) {
    if (spd < identity.ranges.spd[1]) { spd += 1; sum += 1; }
    else if (ler < identity.ranges.ler[1]) { ler += 1; sum += 1; }
    else if (str < identity.ranges.str[1]) { str += 1; sum += 1; }
    else break;
  }
  return [str, ler, spd];
}

export function ytRollIdentity(rng: () => number = Math.random): YtIdentityId {
  const idx = Math.min(YT_IDENTITIES.length - 1, Math.floor(rng() * YT_IDENTITIES.length));
  return YT_IDENTITIES[Math.max(0, idx)].id;
}

export function ytRollHero(identityId: YtIdentityId, rng: () => number = Math.random, taken?: (name: string) => boolean): {
  identity: YtIdentityId;
  heroName: string;
  heroPortrait: string;
  heroModel: string;
  statsRoll: [number, number, number];
} {
  const identity = YT_IDENTITY_MAP[identityId] ?? YT_IDENTITIES[0];
  const portrait = identity.portraits[Math.min(identity.portraits.length - 1, Math.floor(rng() * identity.portraits.length))];
  let heroName = "";
  for (let i = 0; i < 24; i++) {
    const candidate = YT_SURNAMES[ytRandInt(0, YT_SURNAMES.length - 1, rng)] + YT_GIVEN_NAMES[ytRandInt(0, YT_GIVEN_NAMES.length - 1, rng)];
    if (!taken || !taken(candidate)) { heroName = candidate; break; }
  }
  if (!heroName) heroName = "周石头" + Math.floor(rng() * 900 + 100);
  return {
    identity: identity.id,
    heroName,
    heroPortrait: portrait.profile,
    heroModel: portrait.model,
    statsRoll: ytRollStats(identity, rng),
  };
}

/* ------------------------------------------------------------------ */
/* 战役存档状态                                                        */
/* ------------------------------------------------------------------ */

/**
 * 冻结的主档可变字段（进入战役时写入，离开时原样还原）。
 * 注意：字段集合与主存档 `SavePayload` 的可变字段对齐，但不带 savedAt / version / ytCampaign。
 */
export interface YtParkedMain {
  sceneLevel: number;
  sceneName: string;
  previousLevel: number;
  previousScene?: { level: number; name: string; tag?: string } | null;
  x: number;
  y: number;
  dir: [number, number];
  chapter: number;
  party: unknown[];
  reserve: unknown[];
  archived: unknown[];
  inventory?: unknown[];
  money: number;
  level: number;
  exp: number;
  mp: number;
  maxMp: number;
  formation: string;
  adviser: number | null;
  flags: Record<string, true>;
  openedChests: Record<string, true>;
  speed: number;
  shopTier?: number;
  souls?: Record<string, number>;
  gachaPity?: number;
  checkinDates?: string[];
  soulShards?: number;
  soulFragments?: Record<string, number>;
  equipFragments?: Record<string, number>;
  activityRechargeGold?: number;
  activityConsumeGold?: number;
  defeatedEnemies?: string[];
  mallDate?: string;
  mallFreeUsed?: number;
  mallPaidCount?: number;
  mallSeed?: number;
  mallBought?: string[];
  towerSeason?: string;
  towerFloor?: number;
  towerBest?: number;
  towerResetDate?: string;
  ytSeason?: string;
  hanju?: unknown;
  storage?: unknown;
  ytSnapshots?: Record<string, unknown>;
  ytParkedMain?: unknown;
  ytActive?: boolean;
  /** 主档上的限时活动赛季结算记录（借壳冻结期间原样保留）。 */
  seasonSettled?: unknown;
  [key: string]: unknown;
}

/** 战役内快照（退出战役时暂存，再次进入时还原）：直接是顶层 Snap 的可变字段子集。 */
export interface YtCampaignSnapshot {
  sceneLevel: number;
  sceneName: string;
  previousLevel: number;
  previousScene?: { level: number; name: string; tag?: string } | null;
  x: number;
  y: number;
  dir: [number, number];
  party: unknown[];
  reserve: unknown[];
  archived: unknown[];
  money: number;
  level: number;
  exp: number;
  mp: number;
  maxMp: number;
  formation: string;
  adviser: number | null;
  flags: Record<string, true>;
  openedChests: Record<string, true>;
  speed: number;
  shopTier?: number;
  souls?: Record<string, number>;
  gachaPity?: number;
  checkinDates?: string[];
  soulShards?: number;
  soulFragments?: Record<string, number>;
  equipFragments?: Record<string, number>;
  activityRechargeGold?: number;
  activityConsumeGold?: number;
  defeatedEnemies?: string[];
  mallDate?: string;
  mallFreeUsed?: number;
  mallPaidCount?: number;
  mallSeed?: number;
  mallBought?: string[];
  seasonSettled?: unknown;
  towerSeason?: string;
  towerFloor?: number;
  towerBest?: number;
  towerResetDate?: string;
  ytSeason?: string;
  hanju?: unknown;
  storage?: unknown;
  chapter?: number;
}

export interface YtCampaignState {
  v: 1;
  active: boolean;
  season: string;
  identity: YtIdentityId;
  heroName: string;
  heroSex: "m" | "f";
  heroPortrait: string;
  heroModel: string;
  statsRoll: [number, number, number];
  rank: YtRankId;
  /** 主角评级（升阶提升属性与攻防） */
  grade: YtGradeId;
  /** 主角碎片（战斗胜利概率掉落，用于评级升阶） */
  heroShards: number;
  chapter: YtChapterId;
  /** 已经发过主档奖励的章节 id（防重） */
  chapterRewards: string[];
  /** 已收留的同伴 id/名字 */
  companions: string[];
  /** 剧情选择记录（key → value） */
  choices: Record<string, string>;
  /** 已通关周目数 */
  clearCount: number;
  startedAt: number;
  clearedAt?: number;
  /** 战役激活时冻结的主档；非激活时为空 */
  parked: YtParkedMain | null;
  /** 非激活时的战役快照；激活时为空 */
  snapshot: YtCampaignSnapshot | null;
  /** 当前周目内已经结算过的赛季目标（按赛季 id 记） */
  seasonGoals?: string[];
}

export function ytCreateCampaign(
  season: string,
  identityId?: YtIdentityId,
  rng: () => number = Math.random,
  taken?: (name: string) => boolean,
): YtCampaignState {
  const id = identityId && YT_IDENTITY_MAP[identityId] ? identityId : ytRollIdentity(rng);
  const roll = ytRollHero(id, rng, taken);
  return {
    v: 1,
    active: false,
    season,
    identity: roll.identity,
    heroName: roll.heroName,
    heroSex: "m",
    heroPortrait: roll.heroPortrait,
    heroModel: roll.heroModel,
    statsRoll: roll.statsRoll,
    rank: "buyi",
    grade: "B",
    heroShards: 0,
    chapter: "p0",
    chapterRewards: [],
    companions: [],
    choices: {},
    clearCount: 0,
    startedAt: Date.now(),
    parked: null,
    snapshot: null,
    seasonGoals: [],
  };
}

/** 主角武力/智力/速度（含位阶加成与评级升阶加成）。 */
export function ytHeroAttributes(state: Pick<YtCampaignState, "statsRoll" | "rank" | "grade">): [number, number, number] {
  const bonus = ytRankOf(state.rank).bonus + ytGradeOf(state.grade).statBonus;
  return [state.statsRoll[0] + bonus, state.statsRoll[1] + bonus, state.statsRoll[2] + bonus];
}

/**
 * 主角的 CharacterData.stats 形状：[0,0,atk,def,str,ler,spd]。
 * 初始武器/防具之外的裸攻防略高于 0，保证没装备时也能出手。
 */
export function ytHeroCharacterStats(state: Pick<YtCampaignState, "statsRoll" | "rank" | "identity"> & { grade?: YtGradeId }): number[] {
  const [str, ler, spd] = ytHeroAttributes({ ...state, grade: state.grade ?? "B" });
  const gradeDef = ytGradeOf(state.grade);
  const ranged = state.identity === "daotong" ? 1 : 0;
  const atk = 6 + ranged * 4 + Math.floor(ytRankIndex(state.rank) * 0.7) + gradeDef.atkBonus;
  const def = 4 + Math.floor(ytRankIndex(state.rank) * 0.5) + gradeDef.defBonus;
  return [0, 0, atk, def, str, ler, spd];
}

export function ytNormalizeIdentity(raw: unknown): YtIdentityId | null {
  return typeof raw === "string" && (YT_IDENTITIES as { id: string }[]).some((i) => i.id === raw)
    ? (raw as YtIdentityId)
    : null;
}

/** 读档时兜底：坏字段回退，active 但没有冻结主档则强制回到主档（避免把玩家锁在坏档里）。 */
export function normalizeYtCampaign(raw: unknown): YtCampaignState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<YtCampaignState> & Record<string, unknown>;
  const identity = ytNormalizeIdentity(r.identity);
  if (!identity) return null;
  const statsRaw = Array.isArray(r.statsRoll) ? r.statsRoll.map((n) => Number(n)) : null;
  if (!statsRaw || statsRaw.length < 3 || statsRaw.some((n) => !Number.isFinite(n))) return null;
  const def = YT_IDENTITY_MAP[identity];
  const statsRoll: [number, number, number] = [
    ytClamp(Math.round(statsRaw[0]), 1, 99),
    ytClamp(Math.round(statsRaw[1]), 1, 99),
    ytClamp(Math.round(statsRaw[2]), 1, 99),
  ];
  const heroName = typeof r.heroName === "string" && r.heroName.trim() ? r.heroName.trim().slice(0, 12) : "无名氏";
  const portraits = def.portraits;
  const foundPortrait = portraits.find((p) => p.profile === r.heroPortrait && p.model === r.heroModel);
  const fallback = portraits[0];
  const chapterRaw = typeof r.chapter === "string" ? r.chapter : "p0";
  const chapter = (YT_CHAPTER_MAP[chapterRaw]?.id ?? "p0") as YtChapterId;
  const rank = ytRankOf(r.rank).id;
  const grade = ytGradeOf(typeof r.grade === "string" ? r.grade : undefined).id;
  const heroShards = Number.isFinite(Number(r.heroShards)) ? Math.max(0, Math.floor(Number(r.heroShards))) : 0;
  const parked = r.parked && typeof r.parked === "object" ? (r.parked as YtParkedMain) : null;
  const snapshot = r.snapshot && typeof r.snapshot === "object" ? (r.snapshot as YtCampaignSnapshot) : null;
  const active = Boolean(r.active && parked);
  return {
    v: 1,
    active,
    season: typeof r.season === "string" ? r.season : "",
    identity,
    heroName,
    heroSex: r.heroSex === "f" ? "f" : "m",
    heroPortrait: foundPortrait ? foundPortrait.profile : (typeof r.heroPortrait === "string" && r.heroPortrait ? r.heroPortrait : fallback.profile),
    heroModel: foundPortrait ? foundPortrait.model : (typeof r.heroModel === "string" && r.heroModel ? r.heroModel : fallback.model),
    statsRoll,
    rank,
    grade,
    heroShards,
    chapter,
    chapterRewards: Array.isArray(r.chapterRewards) ? r.chapterRewards.filter((x): x is string => typeof x === "string") : [],
    companions: Array.isArray(r.companions) ? r.companions.filter((x): x is string => typeof x === "string") : [],
    choices: r.choices && typeof r.choices === "object" ? Object.fromEntries(Object.entries(r.choices).map(([k, v]) => [k, String(v)])) : {},
    clearCount: Number.isFinite(Number(r.clearCount)) ? Math.max(0, Math.floor(Number(r.clearCount))) : 0,
    startedAt: Number.isFinite(Number(r.startedAt)) ? Number(r.startedAt) : Date.now(),
    clearedAt: Number.isFinite(Number(r.clearedAt)) ? Number(r.clearedAt) : undefined,
    parked: active ? parked : null,
    snapshot: active ? null : snapshot,
    seasonGoals: Array.isArray(r.seasonGoals) ? r.seasonGoals.filter((x): x is string => typeof x === "string") : [],
  };
}

/** 推进章节 / 晋升位阶 / 标记主档奖是否已发。返回新状态与是否真的完成了新的一章。 */
export function ytCompleteChapter(
  state: YtCampaignState,
  chapterId: YtChapterId,
  applyMainReward: boolean,
  heroKills?: number,
): { state: YtCampaignState; firstTime: boolean; advanced: boolean; reward: YtChapterDef["mainReward"] } {
  const def = YT_CHAPTER_MAP[chapterId];
  if (!def) return { state, firstTime: false, advanced: false, reward: undefined };
  const already = state.chapterRewards.includes(chapterId);
  const nextState: YtCampaignState = { ...state };
  const firstTime = !already && !!def.mainReward;
  const reward = firstTime && applyMainReward ? def.mainReward : undefined;
  if (!already) nextState.chapterRewards = [...state.chapterRewards, chapterId];
  const curIdx = YT_CHAPTER_ORDER.indexOf(state.chapter);
  const doneIdx = YT_CHAPTER_ORDER.indexOf(chapterId);
  let advanced = false;
  if (doneIdx >= curIdx) {
    const next = chapterId === "c5" ? "done" : ytNextChapter(chapterId);
    if (next !== state.chapter) {
      nextState.chapter = next;
      advanced = true;
    }
  }
  // 职位只按对敌最后一击击杀数评级，章节推进不再直接改变职位；传入击杀数时同步最新评级。
  if (typeof heroKills === "number") nextState.rank = ytRankForKills(heroKills);
  if (chapterId === "c5" && !state.clearedAt) {
    nextState.clearedAt = Date.now();
    nextState.clearCount = state.clearCount + 1;
  }
  return { state: nextState, firstTime, advanced, reward };
}

export const YT_CHAPTER_TITLES: Record<string, string> = Object.fromEntries(
  YT_CHAPTERS.map((c) => [c.id, c.title]),
);

/** 面板顶部的一句进度描述。 */
export function ytProgressLabel(state: YtCampaignState): string {
  if (state.chapter === "done") return "第一部 · 已通关";
  if (state.chapter === "p0") return "序幕 · 乱世浮沉";
  const c = YT_CHAPTER_MAP[state.chapter];
  if (!c) return "序幕 · 乱世浮沉";
  if (c.status === "open") return c.title;
  return `${c.title}（连载中）`;
}

/** 已经完成的已开放章节数（用于面板进度）。 */
export function ytOpenChaptersDone(state: YtCampaignState): number {
  const openIds = YT_CHAPTERS.filter((c) => c.status === "open").map((c) => c.id);
  return openIds.filter((id) => state.chapterRewards.includes(id)).length;
}

/** 下一章是否已开放可继续（第一部已全部开放，通关后仍可留在战役里刷职阶/重开周目）。 */
export function ytHasOpenNext(state: YtCampaignState): boolean {
  return state.chapter !== "done" && ytChapterOpen(state.chapter);
}

/** 已开放章节总数（含序幕），面板进度显示用。 */
export const YT_OPEN_CHAPTER_COUNT = YT_CHAPTERS.filter((c) => c.status === "open").length;

/** 黄巾战役野外遭遇战按当前章回配置敌军池与星级区间，经验仍走正常战斗结算。 */
const YT_WILD_POOLS: Record<string, string[]> = {
  p0: ["黄巾斥候", "黄巾游骑", "黄巾贼"],
  c1: ["黄巾斥候", "黄巾游骑", "黄巾哨长", "黄巾力士"],
  c2: ["黄巾督军", "黄巾力士", "黄巾斥候", "黄巾贼"],
  c3: ["黄巾符兵", "黄巾术士", "黄巾祭兵", "黄巾斥候"],
  c4: ["黄巾祭兵", "黄巾亲卫", "黄巾术士", "黄巾悍将"],
  c5: ["黄巾亲卫", "黄巾悍将", "黄巾术士", "黄巾渠帅"],
};

/** 黄巾战役敌将星级统一区间：5★ 起步、最高 12★（不影响主线敌将 1–10★）。 */
export const YT_ENEMY_MIN_STAR = 5;
export const YT_ENEMY_MAX_STAR = 12;
const YT_WILD_STAR_RANGES: Record<string, [number, number]> = {
  p0: [5, 5],
  c1: [5, 6],
  c2: [6, 7],
  c3: [7, 9],
  c4: [8, 10],
  c5: [10, 12],
};

export function ytWildPoolFor(chapter: string | undefined): string[] {
  return YT_WILD_POOLS[chapter ?? ""] ?? YT_WILD_POOLS.c1;
}

export function ytWildStarRangeFor(chapter: string | undefined): [number, number] {
  return YT_WILD_STAR_RANGES[chapter ?? ""] ?? YT_WILD_STAR_RANGES.c1;
}