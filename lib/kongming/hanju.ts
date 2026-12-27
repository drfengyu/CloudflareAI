/**
 * 限时活动「半熟英雄」规则 v2（地图版，纯函数，无 React 依赖，可单测）。
 *
 * 参考 FC《半熟英雄》：
 *  - 荆州九城分布在 2000×1660 的舆图上，城与城之间隔着一段路（官道连成路网，城池间 380–760 像素）；
 *  - 我方「半熟军」随机 3 名 SSR+ 武将与 8 名预备兵士据新野起步，其余八城各自独立成军（襄阳军、江夏军、长沙军…），每城有自己的城防（1–5 级）与城收入；
 *  - 每城最多驻守 5 名武将，每将最多带 4 名杂兵；杂兵的攻防由主将属性折算（见 hanjuSoldierStats）；
 *  - 派遣：选我方驻城武将 → 选目标城池 → 生成一条行军路线（路网最短路），武将沿官道以 10 世界像素/秒（HANJU_SPEED）慢速行军，各方向按行进方向切换行走朝向；
 *    敌方 AI 同样派遣单位在地图上匀速行军、攻城、互相攻伐；
 *  - 到敌城 → 城战场次 = min(城防等级, 城中待命守将数)：1 级城无论有多少守将都只打 1 场，守军战败后城中守将（含尚未出战的）全部下野，空城直接占领；
 *    野外撞上敌方行军武将（距离 < HANJU_ENCOUNTER_DIST）→ 野战；战斗为「主将 + 杂兵」对阵，守方享城防加成；
 *  - 攻城无降将：城破时原守将（含尚未出战的）全部下野；战败的武将成为在野，月末庆典按概率加入其他城池（或出现在三选一里被玩家招揽）；
 *  - 游戏内每 5 分钟（HANJU_MONTH_MS）进入月末庆典：各城随机事件（三选一武将 / 丰收收入翻倍 / 欠收收入减半 /
 *    商队来访 / 流民投军 / 瘟疫 / 城防修缮 / 山贼劫掠…），城池月收入为「半熟币」；
 *  - 庆典结束进入内政管理：每名武将每月发俸禄，结算后半熟币为负必须解雇武将补足财政；每城每月可征募「城防等级×8」名兵士（每名 HANJU_SOLDIER_COST 半熟币）；
 *    城内待命武将最高智力越高，修缮城防越便宜（最高减 50%）；多余兵士存为预备兵士，出城前 / 守城战前自动补兵；
 *  - 占满全部九城即「九城一统」通关（每期首次发通关金 700 + 物品）。
 *
 * 存档结构 `HanjuState` 直接写进存档载荷（SavePayload.hanju），读档时经 `normalizeHanjuState` 校验。
 */

/* ------------------------------ 常量 ------------------------------ */

/** 游戏内一个月 = 5 分钟（真实时间，仅在地图场景进行中计时）。 */
export const HANJU_MONTH_MS = 5 * 60 * 1000;
/** 模拟步长：hanjuStep 内部按 50ms 细分，保证野战遭遇不会「跳过」。 */
export const HANJU_STEP_MS = 50;
/** 敌方 AI 思考间隔（游戏内毫秒）。 */
export const HANJU_AI_INTERVAL = 1200;
/** 同一敌方势力两次出兵之间的冷却（游戏内毫秒）；旧版 9–15 秒且出兵率很低，新版更积极但保留领地节奏。 */
export const HANJU_AI_COOLDOWN = 11000;
/** 行军速度：10 世界像素 / 秒（慢速行军；新野→南阳约 500+ 世界px，需走一分钟左右）。 */
export const HANJU_SPEED = 10;
/** 野外遭遇距离（世界像素）。 */
export const HANJU_ENCOUNTER_DIST = 46;
/** 舆图世界大小：半熟英雄舆图 1660×2820（原版 12px 图块按荆州布局重新拼搭）。 */
export const HANJU_WORLD_W = 1660;
export const HANJU_WORLD_H = 2820;
/** 每将最多带的杂兵数（4 个杂兵位）。 */
export const HANJU_SQUAD_MAX = 4;
/** 每城最多驻守武将数。 */
export const HANJU_GARRISON_MAX = 5;
/** 城防最高 5 级。 */
export const HANJU_MAX_DEFENSE = 5;
/** 每城每月征兵名额 = 城防等级 × 该值（Lv1 8 名 … Lv5 40 名）。 */
export const HANJU_RECRUIT_PER_DEF = 8;
/** 城内预备兵士上限（多余兵士在武将出城前 / 守城战前自动补满 4 个杂兵位）。 */
export const HANJU_RESERVE_MAX = 60;
export function hanjuRecruitCap(defense: number): number {
  const lv = Math.max(1, Math.min(HANJU_MAX_DEFENSE, Math.round(Number(defense) || 1)));
  return lv * HANJU_RECRUIT_PER_DEF;
}
/** 开局半熟币。 */
export const HANJU_START_COINS = 120;
/** 开局我方新野的预备兵士数（可供武将出城补充与守城战补充）。 */
export const HANJU_START_RESERVE = 8;
/** 招募 SSR+ 的基础属性下限：武 / 智最高值 ≥180（SSR 180–199，Ultra ≥200）。 */
export const HANJU_SSR_PLUS_MIN = 180;
/** 城防修缮的智力减费上限：最高智力时半价。 */
export const HANJU_FORTIFY_INTEL_MAX_DISCOUNT = 0.5;
/** 征募 1 名兵士（补到武将的杂兵位或存入预备兵士）的价格（半价后）。 */
export const HANJU_SOLDIER_COST = 12;
/** 解雇 1 名武将补充的财政（半熟币）。 */
export const HANJU_DISMISS_COINS = 45;
/** 三选一选中武将但各城驻守已满 5 将时，折算的赏金（半熟币）。 */
export const HANJU_FULL_GARRISON_COINS = 60;
/** 修缮城防的基础费用：当前城防 × 该值。 */
export const HANJU_FORTIFY_BASE_COST = 70;
/** 下野武将在月末庆典加入其他城的概率。 */
export const HANJU_WANDER_JOIN_CHANCE = 0.5;
/** 每将每月俸禄：8 + (武 + 智 + 速) / 90（约 14–19 半熟币）。 */
export const HANJU_SALARY_BASE = 8;

/** 通关奖励：占满全部九城发放（不设首通限制，每次一统均可领取；金币由 700 下调为 350）。 */
export const HANJU_CLEAR_MONEY = 350;
/** 武将等级体系：所有武将开局 Lv1，每级 100 exp，最高 Lv12；升级提升兵力、攻击、防御。 */
export const HANJU_LEVEL_MAX = 12;
export const HANJU_LEVEL_EXP = 100;
/** 每场胜利给参战主将的半熟经验（下调后的口径；野战较少、城战较多）。 */
export const HANJU_VICTORY_EXP_FIELD = 10;
export const HANJU_VICTORY_EXP_CITY = 15;
/** 每升 1 级成长：兵力 +8% 基础、攻击 +6%、防御 +6%（按基础值线性叠加，Lv12 约 +88% / +66% / +66%）。 */
export const HANJU_LEVEL_HP_GROWTH = 0.08;
export const HANJU_LEVEL_ATK_GROWTH = 0.06;
export const HANJU_LEVEL_DEF_GROWTH = 0.06;

export const HANJU_CLEAR_ITEMS: { name: string; count: number }[] = [
  { name: "金仙丹", count: 1 },
  { name: "招魂丹", count: 2 },
  { name: "银仙丹", count: 2 },
];

/** 随机武将池剔除名单：杂兵 / 剧情专属 / 重名占位。 */
export const HANJU_EXCLUDED = new Set<string>([
  "兵士", "山贼", "海贼", "盗贼", "黄巾贼", "蛇", "大蛇", "夫人", "神秘将军", "吕虔2", "文聘2",
]);

/** 势力：玩家固定 "player"；敌城独立势力为 "c:<城池 id>"（襄阳军 = "c:xiangyang"）；下野为 "wander"。 */
export const HANJU_PLAYER = "player";
export const HANJU_WANDER = "wander";
export const hanjuCityFaction = (cityId: string) => `c:${cityId}`;

/** 势力显示名：半熟军 / 襄阳军 / 长沙军 … / 在野。 */
export function hanjuFactionName(faction: string | null | undefined): string {
  if (!faction) return "在野";
  if (faction === "player" || faction === "半熟军") return "半熟军";
  if (faction === "wander") return "在野";
  if (faction.startsWith("c:")) return `${hanjuCityName(faction.slice(2))}军`;
  return faction;
}

/* ------------------------------ 城池与路网 ------------------------------ */

export interface HanjuCityDef {
  id: string;
  name: string;
  /** 舆图世界坐标（像素）。 */
  x: number;
  y: number;
  /** 初始城防 1–5。 */
  defense: number;
  /** 基础月收入（半熟币）。 */
  income: number;
  /** 官道相连的邻城。 */
  links: string[];
}

/**
 * 九城坐标：半熟英雄自制舆图（1660×2820）上的错落布局——北侧南阳—新野—襄阳—江陵—江夏，
 * 隔大江为长沙—武陵—零陵—桂阳；参考原版荆州区域相对方位，但城距与位置重新排布。
 */
export const HANJU_CITIES: HanjuCityDef[] = [
  { id: "wuling", name: "武陵", x: 980, y: 2650, defense: 2, income: 55, links: ["changsha", "lingling", "guiyang"] },
  { id: "lingling", name: "零陵", x: 1390, y: 2180, defense: 2, income: 55, links: ["changsha", "wuling", "guiyang"] },
  { id: "guiyang", name: "桂阳", x: 1290, y: 2540, defense: 2, income: 65, links: ["changsha", "lingling", "wuling"] },
  { id: "jiangling", name: "江陵", x: 780, y: 1100, defense: 3, income: 80, links: ["nanyang", "xinye", "xiangyang", "jiangxia"] },
  { id: "xiangyang", name: "襄阳", x: 235, y: 1275, defense: 5, income: 120, links: ["xinye", "jiangling", "jiangxia"] },
  { id: "jiangxia", name: "江夏", x: 950, y: 1590, defense: 4, income: 95, links: ["xinye", "xiangyang", "jiangling", "changsha"] },
  { id: "nanyang", name: "南阳", x: 980, y: 235, defense: 3, income: 75, links: ["jiangling", "xinye"] },
  { id: "xinye", name: "新野", x: 520, y: 690, defense: 2, income: 70, links: ["nanyang", "jiangling", "xiangyang", "jiangxia"] },
  { id: "changsha", name: "长沙", x: 530, y: 2480, defense: 4, income: 90, links: ["jiangxia", "guiyang", "lingling", "wuling"] },
];

export const HANJU_CITY_BY_ID: Record<string, HanjuCityDef> = Object.fromEntries(
  HANJU_CITIES.map((c) => [c.id, c]),
);

/** 官道（无向边，去重）。 */
export const HANJU_ROADS: [string, string][] = (() => {
  const seen = new Set<string>();
  const out: [string, string][] = [];
  for (const c of HANJU_CITIES) {
    for (const l of c.links) {
      const key = [c.id, l].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      out.push([c.id, l]);
    }
  }
  return out;
})();

/**
 * 行军路线折线路径点（世界坐标）：沿自制舆图上的官道/野径走势，部分路段越野（武陵不通官道）；
 * 仅江夏—长沙经江上木桥跨越大江。key 按字典序 a|b，点序 a→b。
 */
export const HANJU_ROAD_WAYS: Record<string, [number, number][]> = {
  "changsha|guiyang": [[610, 2405], [700, 2350], [770, 2270], [840, 2195], [940, 2165], [1040, 2220], [1120, 2300], [1180, 2400], [1235, 2485]],
  "changsha|jiangxia": [[575, 2395], [630, 2300], [700, 2200], [735, 2075], [790, 1965], [835, 1860], [845, 1765], [900, 1685]],
  "changsha|lingling": [[630, 2425], [760, 2430], [880, 2435], [1000, 2400], [1100, 2310], [1170, 2225], [1250, 2160], [1330, 2120]],
  "changsha|wuling": [[600, 2560], [680, 2600], [770, 2625], [870, 2650]],
  "guiyang|lingling": [[1210, 2465], [1235, 2360], [1295, 2280], [1350, 2225]],
  "guiyang|wuling": [[1190, 2560], [1090, 2575], [1000, 2595]],
  "jiangling|jiangxia": [[845, 1190], [815, 1300], [855, 1415], [890, 1500]],
  "jiangling|nanyang": [[650, 1040], [555, 1015], [470, 930], [445, 800], [520, 690], [600, 585], [640, 460], [730, 380], [840, 345], [915, 300]],
  "jiangling|xiangyang": [[650, 1040], [555, 1015], [450, 1090], [365, 1180], [300, 1235]],
  "jiangling|xinye": [[650, 1040], [555, 1015], [470, 930], [445, 800]],
  "jiangxia|xiangyang": [[890, 1500], [855, 1415], [815, 1300], [845, 1190], [780, 1100], [650, 1040], [555, 1015], [450, 1090], [365, 1180], [300, 1235]],
  "jiangxia|xinye": [[890, 1500], [855, 1415], [815, 1300], [845, 1190], [780, 1100], [650, 1040], [555, 1015], [470, 930], [445, 800]],
  "lingling|wuling": [[1235, 2360], [1200, 2460], [1170, 2560], [1080, 2610], [1020, 2635]],
  "nanyang|xinye": [[915, 300], [840, 345], [730, 380], [640, 460], [600, 585]],
  "xiangyang|xinye": [[300, 1235], [365, 1180], [450, 1090], [555, 1015], [470, 930], [445, 800]],
};

export interface HanjuPoint {
  x: number;
  y: number;
}

/** 一段相邻城池官道的完整折线（含两端城池坐标）。 */
export function hanjuRoadPoints(a: string, b: string): HanjuPoint[] {
  const ca = HANJU_CITY_BY_ID[a];
  const cb = HANJU_CITY_BY_ID[b];
  if (!ca || !cb) return [];
  const start = { x: ca.x, y: ca.y };
  const end = { x: cb.x, y: cb.y };
  if (a < b) {
    const w = HANJU_ROAD_WAYS[`${a}|${b}`] ?? [];
    return [start, ...w.map(([x, y]) => ({ x, y })), end];
  }
  const w = HANJU_ROAD_WAYS[`${b}|${a}`] ?? [];
  return [start, ...[...w].reverse().map(([x, y]) => ({ x, y })), end];
}

/** 整条行军路线（多城）展开成世界坐标折线，供预览/行军共用。 */
export function hanjuPathPoints(path: string[]): HanjuPoint[] {
  const out: HanjuPoint[] = [];
  for (let i = 1; i < path.length; i++) {
    const pts = hanjuRoadPoints(path[i - 1], path[i]);
    for (let k = 0; k < pts.length; k++) {
      if (i > 1 && k === 0) continue;
      out.push(pts[k]);
    }
  }
  if (out.length === 0 && path.length === 1) {
    const c = HANJU_CITY_BY_ID[path[0]];
    if (c) out.push({ x: c.x, y: c.y });
  }
  return out;
}

/** 我方开局据点。 */
export const HANJU_START_CITY = "xinye";
/** 各敌城开局武将数（襄阳 / 江夏 / 长沙 / 江陵 两将，其余一将）。 */
export const HANJU_AI_START_GENERALS: Record<string, number> = {
  xiangyang: 2, jiangxia: 2, changsha: 2, jiangling: 2,
  nanyang: 1, guiyang: 1, wuling: 1, lingling: 1,
};

/** 开局我方武将数。 */
export const HANJU_PLAYER_START_GENERALS = 3;

export function hanjuCityName(cityId: string | null | undefined): string {
  return (cityId && HANJU_CITY_BY_ID[cityId]?.name) || cityId || "";
}

/** 两座相邻城池之间沿官道折线的路程；无路径点时为直线距离。 */
export function hanjuCityDist(a: string, b: string): number {
  const pts = hanjuRoadPoints(a, b);
  if (pts.length < 2) return 0;
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return len;
}

/** 路网最短路（BFS，按跳数；同跳数取总路程更短者）。返回含起终点的城池 id 序列。 */
export function hanjuPath(from: string, to: string): string[] | null {
  if (!HANJU_CITY_BY_ID[from] || !HANJU_CITY_BY_ID[to]) return null;
  if (from === to) return [from];
  const prev: Record<string, string> = {};
  const dist: Record<string, number> = { [from]: 0 };
  const hops: Record<string, number> = { [from]: 0 };
  const queue: string[] = [from];
  const done = new Set<string>();
  while (queue.length) {
    queue.sort((a, b) => hops[a] - hops[b] || dist[a] - dist[b]);
    const cur = queue.shift()!;
    if (done.has(cur)) continue;
    done.add(cur);
    for (const next of HANJU_CITY_BY_ID[cur].links) {
      const nh = hops[cur] + 1;
      const nd = dist[cur] + hanjuCityDist(cur, next);
      if (!(next in hops) || nh < hops[next] || (nh === hops[next] && nd < dist[next])) {
        hops[next] = nh;
        dist[next] = nd;
        prev[next] = cur;
        queue.push(next);
      }
    }
  }
  if (!(to in hops)) return null;
  const path: string[] = [to];
  let cur = to;
  let guard = 0;
  while (cur !== from && guard++ < 32) {
    cur = prev[cur];
    if (!cur) return null;
    path.unshift(cur);
  }
  return path;
}

/** 一条路线的总长度（世界像素）。 */
export function hanjuPathLength(path: string[]): number {
  let len = 0;
  for (let i = 1; i < path.length; i++) len += hanjuCityDist(path[i - 1], path[i]);
  return len;
}

/** 行进朝向（世界坐标 y 向下为正）。 */
export type HanjuFacing = "down" | "up" | "left" | "right";

/**
 * 向量 → 行走朝向：与常规剧情 `dirVectorBetween` + `frameForDir` 同口径——横向优先（|dx| ≥ |dy| 走左右），
 * 纯竖向才走上 / 下，保证四个方向及折线拐弯处朝向都正确。
 */
export function hanjuFacingForVector(dx: number, dy: number): HanjuFacing {
  if (dx === 0 && dy === 0) return "down";
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy > 0 ? "down" : "up";
}

/**
 * 原版单位行走条带 8 帧（逐帧核对张飞 22 / 刘备 20）：
 * 下（朝镜头，露出正脸）0/1、上（背身）2/3、左（脸朝左）4/5、右（脸朝右）6/7。
 * phase 每 120ms +1，同方向两帧交替。注意常规剧情 frameForDir 的上下帧序与此相反，半熟舆图按实际画面朝向修正。
 */
export function hanjuWalkFrameForFacing(facing: HanjuFacing, phase: number): number {
  const base = facing === "down" ? 0 : facing === "up" ? 2 : facing === "left" ? 4 : 6;
  return base + (((Math.floor(phase) % 2) + 2) % 2);
}

/** 沿路线匀速行进：从 departAt 起，走到当前 clock 的位置。 */
export interface HanjuMarchPos {
  x: number;
  y: number;
  /** 已走距离 / 总距离（像素）。 */
  dist: number;
  total: number;
  /** 正走向 path[leg] → path[leg + 1]（0 起：已抵达 path[leg]）。 */
  leg: number;
  /** 行进方向（弧度，用于箭头朝向）。 */
  angle: number;
  /** 当前路段行进朝向（用于行走条带切帧）。 */
  facing: HanjuFacing;
  arrived: boolean;
}

export function hanjuMarchPosition(path: string[], departAt: number, clock: number): HanjuMarchPos {
  const total = Math.max(1, hanjuPathLength(path));
  const elapsed = Math.max(0, clock - departAt);
  const dist = Math.min(total, (elapsed / 1000) * HANJU_SPEED);
  let remain = dist;
  let lastAngle = 0;
  let lastFacing: HanjuFacing = "down";
  for (let i = 1; i < path.length; i++) {
    const pts = hanjuRoadPoints(path[i - 1], path[i]);
    for (let k = 1; k < pts.length; k++) {
      const p0 = pts[k - 1];
      const p1 = pts[k];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const seg = Math.hypot(dx, dy);
      if (seg < 0.001) continue;
      lastAngle = Math.atan2(dy, dx);
      lastFacing = hanjuFacingForVector(dx, dy);
      if (remain <= seg || (i === path.length - 1 && k === pts.length - 1)) {
        const t = Math.max(0, Math.min(1, remain / seg));
        return {
          x: p0.x + dx * t,
          y: p0.y + dy * t,
          dist,
          total,
          leg: i,
          angle: lastAngle,
          facing: lastFacing,
          arrived: dist >= total - 0.5,
        };
      }
      remain -= seg;
    }
  }
  const last = HANJU_CITY_BY_ID[path[path.length - 1]];
  return { x: last?.x ?? 0, y: last?.y ?? 0, dist: total, total, leg: Math.max(0, path.length - 1), angle: lastAngle, facing: lastFacing, arrived: true };
}

/** 行军总时长（毫秒）。 */
export function hanjuMarchDuration(path: string[]): number {
  return (hanjuPathLength(path) / HANJU_SPEED) * 1000;
}

/* ------------------------------ 城防 / 收入 / 俸禄 ------------------------------ */

/** 城防加成：守方（无论敌我）按城防等级获得兵力 / 攻击倍率（最高 5 级 → 兵力 ×1.48、攻击 ×1.40）。 */
export function hanjuCityDefBonus(level: number): { hp: number; atk: number } {
  const lv = Math.max(1, Math.min(HANJU_MAX_DEFENSE, Math.round(Number(level) || 1)));
  return { hp: 1 + 0.12 * (lv - 1), atk: 1 + 0.10 * (lv - 1) };
}

/** 城池基础月收入（半熟币）：基础值 ×(1 + 0.08×(城防-1))。 */
export function hanjuCityIncome(def: HanjuCityDef | string | null | undefined, defense: number): number {
  const d = typeof def === "string" ? HANJU_CITY_BY_ID[def] : def;
  const lv = Math.max(1, Math.min(HANJU_MAX_DEFENSE, Math.round(Number(defense) || 1)));
  if (!d) return 0;
  return Math.round(d.income * (1 + 0.08 * (lv - 1)));
}

/** 武将每月俸禄（半熟币）。 */
export function hanjuSalaryOf(g: { str: number; ler: number; spd: number }): number {
  return HANJU_SALARY_BASE + Math.round(((Number(g.str) || 0) + (Number(g.ler) || 0) + (Number(g.spd) || 0)) / 90);
}

/** 是否 SSR+（武 / 智最高值 ≥180；对应原版稀有度 SSR / Ultra）。 */
export function isHanjuSsrPlus(c: { str: number; ler: number }): boolean {
  return Math.max(Number(c.str) || 0, Number(c.ler) || 0) >= HANJU_SSR_PLUS_MIN;
}

/* ------------------------------ 状态结构 ------------------------------ */

export type HanjuStatus = "playing" | "won" | "lost";

export interface HanjuChar {
  name: string;
  str: number;
  ler: number;
  spd: number;
}

export interface HanjuGeneral {
  id: string;
  name: string;
  /** 当前所属势力："player" | "c:<城>" | "wander"。 */
  faction: string;
  /** 驻守城 / 出发城 / 战败地（下野时）。 */
  cityId: string;
  hp: number;
  maxHp: number;
  str: number;
  ler: number;
  spd: number;
  atk: number;
  def: number;
  /** 0–4 名杂兵。 */
  soldiers: number;
  /** 每月俸禄（半熟币）。 */
  salary: number;
  status: "idle" | "march" | "wander";
  /** 武将等级：开局 1，最高 12；升级提升兵力攻防，战败下野降 1 级。 */
  level: number;
  /** 当前等级内已积累的半熟经验（满 100 升 1 级）。 */
  exp: number;
  /** 最近一次战败 / 解雇的月份（月末庆典战败武将概率加入其他城）。 */
  defeatedMonth?: number;
  /** 战败 / 被解雇前效力的势力（「加入其他城」要避开原势力）。 */
  lastFaction?: string;
}

export interface HanjuCityState {
  id: string;
  owner: string;
  /** 城防 1–5。 */
  defense: number;
  /** 本月收入倍率（丰收 2 / 欠收 0.5 / 平时 1），月结算后重置。 */
  incomeMul: number;
  /** 本月剩余可征募兵士数（= 城防等级 × 8，进入内政时刷新）。 */
  recruitLeft: number;
  /** 城内预备兵士：多招的兵士先存城里，武将出城前与城防战自动补满 4 个杂兵位。 */
  reserve?: number;
  /** 本月是否已修缮过城防。 */
  fortified?: boolean;
  /** 最近一月该城触发的庆典事件（展示用）。 */
  lastEvent?: string;
}

export interface HanjuMarch {
  id: string;
  generalId: string;
  faction: string;
  /** 行经城池序列：path[0] 出发城，path[path.length-1] 目的地。 */
  path: string[];
  /** 出发时刻（模拟时钟毫秒）。 */
  departAt: number;
  /** 下一个尚未抵达的 path 下标（1 起）。 */
  leg: number;
  targetCityId: string;
}

export interface HanjuLogEntry {
  month: number;
  clock: number;
  text: string;
  tone: "good" | "bad" | "info";
}

export type HanjuBattleSide = "att" | "def";
export type HanjuBattleOrder = "attack" | "assault" | "guard" | "skill";
export type HanjuBattleResult = "att" | "def" | "flee";

/** 智将「5级内计谋」（原版 1–5 级习得表：炼火计 / 赤心计 / 水途计 / 落木计 / 嘲骂计）。 */
export const HANJU_WISE_LEARN_LEVEL = 5;
export const HANJU_WISE_SKILLS = ["炼火计", "赤心计", "水途计", "落木计", "嘲骂计"] as const;

export interface HanjuSkillDef {
  name: string;
  /** 智将武将等级达到该等级才可使用本计谋。 */
  level: number;
  cost: number;
  kind: "attack" | "heal" | "debuff";
  coef: number;
  property: string;
  desc: string;
}

export const HANJU_WISE_SKILL_DEFS: Record<string, HanjuSkillDef> = {
  炼火计: { name: "炼火计", level: 1, cost: 2, kind: "attack", coef: 100, property: "火", desc: "火攻敌全体（谋略点 2）" },
  赤心计: { name: "赤心计", level: 2, cost: 3, kind: "heal", coef: 200, property: "回复", desc: "回复我方全体兵力（谋略点 3）" },
  水途计: { name: "水途计", level: 3, cost: 3, kind: "attack", coef: 100, property: "水", desc: "水攻敌全体（谋略点 3）" },
  落木计: { name: "落木计", level: 4, cost: 2, kind: "attack", coef: 120, property: "木", desc: "木攻敌全体（谋略点 2）" },
  嘲骂计: { name: "嘲骂计", level: 5, cost: 4, kind: "debuff", coef: 0, property: "挑衅", desc: "挑衅敌主将，使其攻击与防御下降两成（每场一次，谋略点 4）" },
};

/** 原版阵形加成：按 5 个站位给「攻击倍率 / 受到伤害倍率」；站位 0 = 主将（取其最擅攻击的站位），1–4 = 杂兵。 */
export interface HanjuFormationDef {
  name: string;
  /** 智将武将等级达到该等级才可使用本阵形（散开阵 Lv1 恒定可用）。 */
  level: number;
  cost: number;
  attack: number[];
  getHurt: number[];
  note: string;
}

export const HANJU_FORMATIONS: HanjuFormationDef[] = [
  { name: "散开阵", level: 1, cost: 0, attack: [1, 1, 1, 1, 1], getHurt: [1, 1, 1, 1, 1], note: "基础阵形，无消耗" },
  { name: "鹤翼阵", level: 1, cost: 8, attack: [1.5, 1.2, 1.2, 1.2, 1.2], getHurt: [1.3, 1.1, 1.1, 1.1, 1.1], note: "主将攻击 ×1.5，全员攻升受伤害也稍增" },
  { name: "冲方阵", level: 2, cost: 12, attack: [1.6, 1.6, 1.2, 1.6, 1.6], getHurt: [0.8, 0.8, 0.6, 0.8, 0.8], note: "主将攻击 ×1.6、减伤，杂兵亦受强化" },
  { name: "白马阵", level: 4, cost: 8, attack: [1, 1, 1, 1, 1], getHurt: [1, 1, 1, 1, 1], note: "轻骑游阵（本作维持攻防基准）" },
  { name: "鱼鳞阵", level: 5, cost: 8, attack: [1.5, 1.5, 1.5, 0.1, 0.1], getHurt: [0.6, 0.6, 0.6, 0.5, 0.5], note: "主将与前列攻击 ×1.5，后列杂兵攻击极低但耐打" },
  { name: "锋箭阵", level: 6, cost: 16, attack: [1.8, 0.05, 0.5, 0.5, 0.05], getHurt: [1, 0.1, 0.7, 0.7, 0.1], note: "主将攻击 ×1.8，两侧杂兵殿后" },
  { name: "一字阵", level: 8, cost: 16, attack: [1.5, 1.5, 1.5, 1.5, 1.5], getHurt: [1.4, 1.4, 1.4, 1.4, 1.4], note: "全员攻击 ×1.5，但受到伤害 ×1.4" },
  { name: "背水阵", level: 10, cost: 24, attack: [2, 2, 2, 2, 2], getHurt: [1.8, 1.8, 1.8, 1.8, 1.8], note: "全员攻击 ×2，受到伤害 ×1.8" },
  { name: "静寂阵", level: 11, cost: 32, attack: [1, 1, 1, 1, 1], getHurt: [0.5, 0.5, 0.5, 0.5, 0.5], note: "全员受到伤害减半" },
  { name: "八卦阵", level: 12, cost: 45, attack: [1, 1, 1, 1, 1], getHurt: [0.8, 0.8, 0.8, 0.8, 0.8], note: "全员受到伤害 ×0.8" },
];

export function hanjuWiseSkillUnlockLevel(name: string): number {
  return HANJU_WISE_SKILL_DEFS[name]?.level ?? 1;
}

export function hanjuFormationUnlockLevel(name: string): number {
  return hanjuFormationDef(name).level ?? 1;
}

export function hanjuFormationDef(name: string | null | undefined): HanjuFormationDef {
  return HANJU_FORMATIONS.find((f) => f.name === name) ?? HANJU_FORMATIONS[0];
}

/** 智将：智力高于武力（原版武力、智力直接用 30–255 原值）。 */
export function hanjuIsWise(g: { str?: number; ler?: number } | null | undefined): boolean {
  const str = Number(g?.str) || 0;
  const ler = Number(g?.ler) || 0;
  return ler > str;
}

/** 智将每场战斗的谋略点上限：智力 / 5（约 200 智 → 40，诸葛亮 255 → 51）。 */
export function hanjuWiseMaxMp(ler: number): number {
  return Math.max(12, Math.round(clampNum(Number(ler) || 0, 0, 270) / 5));
}

export interface HanjuWiseState {
  wise: boolean;
  /** 智将等级（对应计谋 / 阵形解锁；缺省按 1 级）。 */
  level?: number;
  mp: number;
  maxMp: number;
  /** 主将智力（计谋伤害 / 回复按它折算）。 */
  ler?: number;
  skills: string[];
  formations: string[];
  formation: string;
  /** 本场是否已被对方「嘲骂计」挑衅（攻击、防御已降两成）。 */
  taunted?: boolean;
}

/** 构造一方智将战斗状态（非智将无计谋、无谋略点，只能维持散开阵）。 */
export function hanjuMakeWise(g: { str?: number; ler?: number; level?: number }): HanjuWiseState {
  const wise = hanjuIsWise(g);
  const level = clampNum(Math.round(Number(g.level) || 1), 1, HANJU_LEVEL_MAX);
  const maxMp = wise ? hanjuWiseMaxMp(Number(g.ler) || 0) : 0;
  return {
    wise,
    level,
    mp: maxMp,
    maxMp,
    ler: Math.round(Number(g.ler) || 0),
    skills: wise ? [...HANJU_WISE_SKILLS] : [],
    formations: wise ? HANJU_FORMATIONS.map((f) => f.name) : [HANJU_FORMATIONS[0].name],
    formation: HANJU_FORMATIONS[0].name,
    taunted: false,
  };
}

/** 读取某方智将状态；旧存档中缺失时按非智将兜底，等级从该方主将单位兜底。 */
export function hanjuBattleWise(battle: HanjuBattleState, side: HanjuBattleSide): HanjuWiseState {
  const saved = side === "att" ? battle.attWise : battle.defWise;
  const unitLevel = Math.max(1, Math.min(HANJU_LEVEL_MAX, Math.round(Number(battle.units.find((u) => u.side === side && u.kind === "general")?.level) || 1)));
  if (saved && typeof saved === "object") {
    const formations = Array.isArray(saved.formations) && saved.formations.length ? saved.formations : [HANJU_FORMATIONS[0].name];
    const formation = saved.formation && formations.includes(saved.formation) ? saved.formation : formations[0];
    return {
      ...saved,
      level: Math.max(1, Math.min(HANJU_LEVEL_MAX, Math.round(Number(saved.level) || unitLevel))),
      skills: Array.isArray(saved.skills) ? saved.skills : [],
      formations,
      formation,
      mp: Math.max(0, Number(saved.mp) || 0),
      maxMp: Math.max(0, Number(saved.maxMp) || 0),
      ler: Math.max(1, Number(saved.ler) || 100),
      taunted: Boolean(saved.taunted),
    };
  }
  return { wise: false, level: unitLevel, mp: 0, maxMp: 0, ler: 100, skills: [], formations: [HANJU_FORMATIONS[0].name], formation: HANJU_FORMATIONS[0].name, taunted: false };
}

export interface HanjuBattleUnit {
  key: string;
  side: HanjuBattleSide;
  kind: "general" | "soldier";
  name: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  /** 小兵等级跟随主将（主将与杂兵均带等级，战斗 UI 显示 LV）。 */
  level?: number;
}

export interface HanjuBattleEvent {
  actor: string;
  actorSide: HanjuBattleSide;
  actorKind: "general" | "soldier";
  target: string;
  targetSide: HanjuBattleSide;
  targetKind: "general" | "soldier";
  dmg: number;
  crit: boolean;
  killed: boolean;
  hpAfter: number;
  text: string;
  /** 事件表现：普攻 / 计谋伤害 / 回复 / 变阵·挑衅等非伤害效果。 */
  effect?: "attack" | "skill" | "heal" | "debuff";
  /** 计谋名（effect 为 skill / heal / debuff 时）。 */
  skill?: string;
}

export interface HanjuBattleState {
  id: string;
  kind: "field" | "siege" | "defend";
  cityId: string | null;
  attackerId: string;
  defenderId: string;
  attackerName: string;
  defenderName: string;
  attackerFaction: string;
  defenderFaction: string;
  /** 守方所在城防等级（野战为 0）。 */
  cityDefense: number;
  /** 攻城 / 守城战当前场次（1 起）与总场次（= min(城防等级, 城中待命守将数)；1 级城无论多少守将都只打 1 场；野战为 1/1）。 */
  wave?: number;
  wavesTotal?: number;
  attMul: { hp: number; atk: number };
  defMul: { hp: number; atk: number };
  units: HanjuBattleUnit[];
  round: number;
  lastOrder?: HanjuBattleOrder;
  lastEvents?: HanjuBattleEvent[];
  result: HanjuBattleResult | null;
  title: string;
  /** 双方智将状态：谋略点、可用计谋与阵形（非智将无谋略点）。 */
  attWise?: HanjuWiseState;
  defWise?: HanjuWiseState;
  /** 最近施放的计谋 / 变阵（战斗标题栏展示）。 */
  lastSkill?: string;
  lastFormation?: string;
  /** 野战场地（舆图世界坐标，用于战报标注）。 */
  x?: number;
  y?: number;
}

export type HanjuCityEventKind =
  | "harvest" | "poor" | "draw" | "merchant" | "recruit" | "plague" | "fortify" | "bandit" | "calm";

export interface HanjuCityEvent {
  cityId: string;
  cityName: string;
  owner: string;
  kind: HanjuCityEventKind;
  title: string;
  text: string;
  /** 三选一候选。 */
  candidates?: HanjuChar[];
  /** 已选中的候选下标；-1 = 放弃；null = 还没选。 */
  picked?: number | null;
  resolved?: boolean;
  /** 事件直接带来的半熟币增减。 */
  coins?: number;
  /** 三选一时各城驻守已满，选中武将折算的赏金；>0 表示未入队。 */
  fullComp?: number;
}

export interface HanjuFestival {
  month: number;
  events: HanjuCityEvent[];
  cursor: number;
  stage: "events" | "income" | "done";
  income: { cityId: string; cityName: string; base: number; mul: number; coins: number }[];
  incomeTotal: number;
  wanderJoins: { name: string; cityId: string }[];
  extraCoins: number;
  /** 所有事件处理完、进入收入结算前，是否已把事件奖励算进 coins。 */
  settled?: boolean;
}

export interface HanjuDomestic {
  month: number;
  salaryTotal: number;
  dismissed: { id: string; name: string; coins: number }[];
  note?: string | null;
  /** 进入内政时：是否已因财政为负强制解雇。 */
  forced?: boolean;
}

export interface HanjuBattleReward {
  battleId: string;
  title: string;
  /** 攻城 / 守城胜利结算的城收入（半熟币；野战为 0 或按战场未结算）。 */
  cityIncome: number;
  /** 野战 / 城战胜利经验（下调口径）。 */
  exp: number;
  levelUps: { name: string; from: number; to: number }[];
  demotions: { name: string; from: number; to: number }[];
  coinsTotal: number;
}

export interface HanjuState {
  v: 2;
  season: string;
  seed: number;
  /** 模拟随机数状态（LCG）。 */
  rng: number;
  /** 当前月份（1 起）。 */
  month: number;
  /** 本月已过的游戏内毫秒（0 → HANJU_MONTH_MS）。 */
  clock: number;
  nextAiAt: number;
  /** 各敌方势力的下次可出兵时刻（clock 毫秒）。 */
  aiNext: Record<string, number>;
  coins: number;
  status: HanjuStatus;
  cities: HanjuCityState[];
  generals: HanjuGeneral[];
  marches: HanjuMarch[];
  log: HanjuLogEntry[];
  nextId: number;
  /** 本期限时活动通关奖励是否已发。 */
  rewardClaimed?: boolean;
  /** 待玩家操作的战斗（野战 / 攻城 / 守城）。非空时模拟暂停。 */
  pendingBattle?: HanjuBattleState | null;
  festival?: HanjuFestival | null;
  domestic?: HanjuDomestic | null;
  /** 可抽取的武将池（开局传入，随存档保存以便庆典三选一与新将入城）。 */
  pool: HanjuChar[];
  stat?: { won: number; lost: number; captured: number; months: number };
  /** 最近一次玩家参战胜利的结算摘要（城收入 / 经验 / 升级 / 降级），用于地图战报横幅。 */
  lastBattleReward?: HanjuBattleReward | null;
}

/* ------------------------------ 随机数 ------------------------------ */

function clampNum(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

/** FNV-1a：把期号 / 种子文本散列成 32 位种子。 */
export function hanjuHashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = (seed || 1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 存档内的 LCG 随机数：直接推进 state.rng，保证同步推进可复现。 */
function nextRand(s: { rng: number }): number {
  s.rng = (Math.imul(s.rng >>> 0, 1664525) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}

function randInt(s: { rng: number }, n: number): number {
  return Math.floor(nextRand(s) * Math.max(1, n));
}

function shuffleWith<T>(list: readonly T[], rand: () => number): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ------------------------------ 将面数值 ------------------------------ */

export interface HanjuStatBlock {
  str: number;
  ler: number;
  spd: number;
  hp: number;
  atk: number;
  def: number;
}

/** 等级成长倍率：Lv1 为 1，每升 1 级兵力 +8%、攻击 +6%、防御 +6%（最高 Lv12）。 */
export function hanjuLevelMuls(level: number): { hp: number; atk: number; def: number } {
  const n = clampNum(Math.round(Number(level) || 1), 1, HANJU_LEVEL_MAX) - 1;
  return {
    hp: 1 + n * HANJU_LEVEL_HP_GROWTH,
    atk: 1 + n * HANJU_LEVEL_ATK_GROWTH,
    def: 1 + n * HANJU_LEVEL_DEF_GROWTH,
  };
}

/**
 * 武将属性按常规剧情原版数值：武力 / 智力 / 速度直接用 30–255 原值（不再压缩）；
 * 兵力基准仍沿用半熟英雄旧口径（300 + 武 × 2.2），攻防按原值折算，再按武将等级放大攻防兵力。
 */
export function hanjuGeneralStats(c: { name?: string; str: number; ler: number; spd?: number; level?: number }): HanjuStatBlock {
  const str = Math.round(clampNum(Number(c.str) || 0, 20, 270));
  const ler = Math.round(clampNum(Number(c.ler) || 0, 20, 270));
  const spd = Math.round(clampNum(Number(c.spd) || 0, 10, 270));
  const mul = hanjuLevelMuls(Number(c.level) || 1);
  const maxHp = Math.round((300 + str * 2.2) * mul.hp);
  const atk = Math.round((40 + str * 0.62) * mul.atk);
  const def = Math.round((24 + ler * 0.55) * mul.def);
  return { str, ler, spd, hp: maxHp, atk, def };
}

/** 把武将等级设为 nextLevel 并同步重算兵力 / 攻击 / 防御（升级加兵量，降级压缩上限）。 */
export function hanjuSetGeneralLevel(g: HanjuGeneral, nextLevel: number): void {
  const oldLevel = clampNum(Math.round(Number(g.level) || 1), 1, HANJU_LEVEL_MAX);
  const target = clampNum(Math.round(Number(nextLevel) || 1), 1, HANJU_LEVEL_MAX);
  const oldMax = Math.max(1, Math.round(Number(g.maxHp) || 1));
  const st = hanjuGeneralStats({ str: g.str, ler: g.ler, spd: g.spd, level: target });
  g.level = target;
  g.maxHp = st.hp;
  g.atk = st.atk;
  g.def = st.def;
  if (target > oldLevel) {
    // 升级：提升的上限直接补给当前兵力（满血收益）。
    g.hp = Math.min(st.hp, Math.max(1, Math.round(Number(g.hp) || 1) + Math.max(0, st.hp - oldMax)));
  } else if (target < oldLevel) {
    g.hp = Math.min(st.hp, Math.max(1, Math.round(Number(g.hp) || 1)));
  } else {
    g.hp = Math.min(st.hp, Math.max(1, Math.round(Number(g.hp) || 1)));
  }
  g.exp = Math.max(0, Math.floor(Number(g.exp) || 0));
  if (target >= HANJU_LEVEL_MAX) g.exp = 0;
}

/** 获得半熟经验并自动升级（每级 100 exp，最高 Lv12）；返回升级前后等级。 */
export function hanjuGainGeneralExp(g: HanjuGeneral, amount: number): { from: number; to: number; exp: number } {
  const from = clampNum(Math.round(Number(g.level) || 1), 1, HANJU_LEVEL_MAX);
  g.level = from;
  g.exp = Math.max(0, Math.floor(Number(g.exp) || 0));
  if (from >= HANJU_LEVEL_MAX) {
    g.level = HANJU_LEVEL_MAX;
    g.exp = 0;
    return { from, to: g.level, exp: 0 };
  }
  g.exp += Math.max(0, Math.floor(Number(amount) || 0));
  while (g.level < HANJU_LEVEL_MAX && g.exp >= HANJU_LEVEL_EXP) {
    g.exp -= HANJU_LEVEL_EXP;
    hanjuSetGeneralLevel(g, g.level + 1);
  }
  if (g.level >= HANJU_LEVEL_MAX) g.exp = 0;
  return { from, to: g.level, exp: g.exp };
}

/** 战败下野：等级降 1 级（最低 Lv1），并按新等级重算兵力攻防上限；返回降级前后等级。 */
export function hanjuDemoteGeneral(g: HanjuGeneral): { from: number; to: number } {
  const from = clampNum(Math.round(Number(g.level) || 1), 1, HANJU_LEVEL_MAX);
  g.level = from;
  if (from <= 1) {
    g.level = 1;
    g.exp = 0;
    return { from: 1, to: 1 };
  }
  const target = from - 1;
  g.exp = 0;
  hanjuSetGeneralLevel(g, target);
  return { from, to: g.level };
}

/** 杂兵数值：攻防受主将影响（主将越强，带的杂兵越能打、越耐打）。 */
export function hanjuSoldierStats(g: { atk: number; def: number; spd: number; ler?: number }): { hp: number; atk: number; def: number; spd: number } {
  const atk = Math.max(0, Number(g.atk) || 0);
  const def = Math.max(0, Number(g.def) || 0);
  const spd = Math.max(0, Number(g.spd) || 0);
  return {
    hp: Math.round(66 + def * 0.9),
    atk: Math.round(16 + atk * 0.34),
    def: Math.round(4 + def * 0.6),
    spd: Math.round(30 + spd * 0.15),
  };
}

function makeGeneral(s: { nextId: number }, c: HanjuChar, faction: string, cityId: string, soldiers = HANJU_SQUAD_MAX): HanjuGeneral {
  const st = hanjuGeneralStats(c);
  const id = `g${s.nextId++}`;
  return {
    id,
    name: c.name,
    faction,
    cityId,
    hp: st.hp,
    maxHp: st.hp,
    str: st.str,
    ler: st.ler,
    spd: st.spd,
    atk: st.atk,
    def: st.def,
    soldiers: clampNum(Math.round(soldiers), 0, HANJU_SQUAD_MAX),
    salary: hanjuSalaryOf(st),
    status: "idle",
    level: 1,
    exp: 0,
  };
}

/* ------------------------------ 查询辅助 ------------------------------ */

export function hanjuCity(state: HanjuState, cityId: string | null | undefined): HanjuCityState | undefined {
  return cityId ? state.cities.find((c) => c.id === cityId) : undefined;
}

export function hanjuGeneral(state: HanjuState, id: string | null | undefined): HanjuGeneral | undefined {
  return id ? state.generals.find((g) => g.id === id) : undefined;
}

export function hanjuMarchOf(state: HanjuState, generalId: string): HanjuMarch | undefined {
  return state.marches.find((m) => m.generalId === generalId);
}

/** 城中驻守（待命）的武将。 */
export function hanjuGarrison(state: HanjuState, cityId: string, faction?: string): HanjuGeneral[] {
  const city = hanjuCity(state, cityId);
  const owner = faction ?? city?.owner ?? "";
  return state.generals.filter((g) => g.status === "idle" && g.cityId === cityId && g.faction === owner);
}

export function hanjuPlayerGenerals(state: HanjuState): HanjuGeneral[] {
  return state.generals.filter((g) => g.faction === "player");
}

export function hanjuWanderers(state: HanjuState): HanjuGeneral[] {
  return state.generals.filter((g) => g.status === "wander");
}

export function hanjuOwnedCities(state: HanjuState, faction = "player"): HanjuCityState[] {
  return state.cities.filter((c) => c.owner === faction);
}

export function hanjuCityCounts(state: HanjuState): { player: number; enemy: number } {
  let player = 0;
  let enemy = 0;
  for (const c of state.cities) {
    if (c.owner === "player") player += 1;
    else enemy += 1;
  }
  return { player, enemy };
}

/** 城池的月收入（含当月丰收 / 欠收倍率）。 */
export function hanjuCityMonthlyIncome(state: HanjuState, cityId: string): number {
  const c = hanjuCity(state, cityId);
  if (!c) return 0;
  return Math.round(hanjuCityIncome(c.id, c.defense) * (c.incomeMul ?? 1));
}

/* ------------------------------ 开局 ------------------------------ */

/** 点将开局：我方 3 名随机武将据新野；其余八城各自独立成军（1–2 名守将）。 */
export function createHanjuGame(seed: number, pool: HanjuChar[], season: string): HanjuState {
  const safeSeed = (seed >>> 0) || 1;
  const rng = mulberry32(safeSeed);
  const seen = new Set<string>();
  const candidates: HanjuChar[] = [];
  for (const c of pool ?? []) {
    const name = String(c?.name ?? "").trim();
    if (!name || seen.has(name) || HANJU_EXCLUDED.has(name)) continue;
    seen.add(name);
    candidates.push({ name, str: Number(c.str) || 0, ler: Number(c.ler) || 0, spd: Number(c.spd) || 0 });
  }
  const deck = shuffleWith(candidates, rng);

  const cities: HanjuCityState[] = HANJU_CITIES.map((def) => ({
    id: def.id,
    owner: def.id === HANJU_START_CITY ? "player" : hanjuCityFaction(def.id),
    defense: clampNum(def.defense, 1, HANJU_MAX_DEFENSE),
    incomeMul: 1,
    recruitLeft: def.id === HANJU_START_CITY ? hanjuRecruitCap(def.defense) : 0,
    reserve: def.id === HANJU_START_CITY ? HANJU_START_RESERVE : 0,
    fortified: false,
  }));

  const s: HanjuState = {
    v: 2,
    season,
    seed: safeSeed,
    rng: (safeSeed ^ 0x9e3779b9) >>> 0,
    month: 1,
    clock: 0,
    nextAiAt: 1800,
    aiNext: Object.fromEntries(HANJU_CITIES.filter((c) => c.id !== HANJU_START_CITY).map((c, i) => [hanjuCityFaction(c.id), 9000 + i * 1800])),
    coins: HANJU_START_COINS,
    status: "playing",
    cities,
    generals: [],
    marches: [],
    log: [],
    nextId: 1,
    rewardClaimed: false,
    pendingBattle: null,
    festival: null,
    domestic: null,
    pool: candidates,
    stat: { won: 0, lost: 0, captured: 0, months: 0 },
  };

  const pickedPlayer: string[] = [];
  const pickedEnemy: string[] = [];
  // 玩家开局随机 3 名 SSR+ 武将（武 / 智 ≥180）；若点将池 SSR+ 不足 3 人则退回全池补齐。
  const eliteDeck = shuffleWith(candidates.filter(isHanjuSsrPlus), rng);
  const playerDeck = eliteDeck.length >= HANJU_PLAYER_START_GENERALS ? eliteDeck : deck;
  const chosenPlayer: HanjuChar[] = [];
  for (let i = 0; i < HANJU_PLAYER_START_GENERALS; i++) {
    const c = playerDeck[i];
    if (!c) break;
    chosenPlayer.push(c);
  }
  for (const c of chosenPlayer) {
    s.generals.push(makeGeneral(s, c, "player", HANJU_START_CITY));
    pickedPlayer.push(c.name);
  }
  const playerNames = new Set(chosenPlayer.map((c) => c.name));
  const enemyDeck = deck.filter((c) => !playerNames.has(c.name));
  let enemyIdx = 0;
  for (const def of HANJU_CITIES) {
    if (def.id === HANJU_START_CITY) continue;
    const count = HANJU_AI_START_GENERALS[def.id] ?? 1;
    const faction = hanjuCityFaction(def.id);
    const names: string[] = [];
    for (let i = 0; i < count; i++) {
      const c = enemyDeck[enemyIdx++];
      if (!c) break;
      s.generals.push(makeGeneral(s, c, faction, def.id));
      names.push(c.name);
    }
    if (names.length) pickedEnemy.push(`${def.name}军·${names.join("/")}`);
  }

  s.log.push({
    month: 1,
    clock: 0,
    tone: "info",
    text: `点将揭幕：半熟军 据新野，点出 SSR+ 豪杰 ${pickedPlayer.join("、")}，并拨 8 名预备兵士；其余八城各自成军（${pickedEnemy.join("，")}）。占满九城者一统荆州！`,
  });
  return s;
}

/* ------------------------------ 日志 / 克隆 ------------------------------ */

function pushLog(s: HanjuState, text: string, tone: HanjuLogEntry["tone"] = "info") {
  s.log.unshift({ month: s.month, clock: s.clock, text, tone });
  if (s.log.length > 60) s.log.length = 60;
}

function removeMarch(s: HanjuState, marchId: string) {
  const i = s.marches.findIndex((m) => m.id === marchId);
  if (i >= 0) s.marches.splice(i, 1);
}

function cloneState(state: HanjuState): HanjuState {
  return {
    ...state,
    cities: state.cities.map((c) => ({ ...c })),
    generals: state.generals.map((g) => ({ ...g })),
    marches: state.marches.map((m) => ({ ...m, path: m.path.slice() })),
    log: state.log.slice(),
    pendingBattle: state.pendingBattle
      ? cloneBattle({ ...state.pendingBattle, lastEvents: state.pendingBattle.lastEvents?.map((e) => ({ ...e })) })
      : null,
    festival: state.festival
      ? {
        ...state.festival,
        events: state.festival.events.map((e) => ({ ...e, candidates: e.candidates?.map((c) => ({ ...c })) })),
        income: state.festival.income.map((r) => ({ ...r })),
        wanderJoins: state.festival.wanderJoins.map((w) => ({ ...w })),
      }
      : null,
    domestic: state.domestic
      ? { ...state.domestic, dismissed: state.domestic.dismissed.map((d) => ({ ...d })) }
      : null,
    stat: state.stat ? { ...state.stat } : { won: 0, lost: 0, captured: 0, months: 0 },
    lastBattleReward: state.lastBattleReward
      ? {
        ...state.lastBattleReward,
        levelUps: state.lastBattleReward.levelUps.map((x) => ({ ...x })),
        demotions: state.lastBattleReward.demotions.map((x) => ({ ...x })),
      }
      : null,
    pool: state.pool,
  };
}

/* ------------------------------ 战斗 ------------------------------ */

export function hanjuBattleOrderMod(order: HanjuBattleOrder): { atk: number; def: number } {
  if (order === "assault") return { atk: 1.2, def: 0.85 };
  if (order === "guard") return { atk: 0.85, def: 1.5 };
  return { atk: 1, def: 1 };
}

function buildBattleSide(prefix: HanjuBattleSide, g: HanjuGeneral, hpMul: number, atkMul: number): HanjuBattleUnit[] {
  const units: HanjuBattleUnit[] = [];
  const lv = Math.max(1, Math.min(HANJU_LEVEL_MAX, Math.round(Number(g.level) || 1)));
  units.push({
    key: `${prefix}:gen`,
    side: prefix,
    kind: "general",
    name: g.name,
    hp: Math.max(1, Math.round(g.hp * hpMul)),
    maxHp: Math.max(1, Math.round(g.maxHp * hpMul)),
    atk: Math.max(1, Math.round(g.atk * atkMul)),
    def: g.def,
    spd: g.spd,
    level: lv,
  });
  const st = hanjuSoldierStats(g);
  const n = clampNum(g.soldiers, 0, HANJU_SQUAD_MAX);
  for (let i = 0; i < n; i++) {
    const hp = Math.max(1, Math.round(st.hp * hpMul));
    units.push({
      key: `${prefix}:s${i}`,
      side: prefix,
      kind: "soldier",
      name: "杂兵",
      hp,
      maxHp: hp,
      atk: Math.max(1, Math.round(st.atk * atkMul)),
      def: st.def,
      spd: st.spd,
      level: lv,
    });
  }
  return units;
}

/** 组织一场战斗（不改变模拟时钟）。kind: field 野战 / siege 我方攻城 / defend 敌方来攻我城。 */
export function hanjuMakeBattle(
  state: HanjuState,
  kind: HanjuBattleState["kind"],
  attackerId: string,
  defenderId: string,
  cityId: string | null,
  at?: { x: number; y: number } | null,
  wave = 1,
  wavesTotal?: number,
): HanjuBattleState {
  const att = hanjuGeneral(state, attackerId)!;
  const def = hanjuGeneral(state, defenderId)!;
  const city = cityId ? hanjuCity(state, cityId) : undefined;
  const lv = city ? clampNum(city.defense, 1, HANJU_MAX_DEFENSE) : 0;
  const bonus = lv > 0 ? hanjuCityDefBonus(lv) : { hp: 1, atk: 1 };
  // 城战场次 = min(城防等级, 城中待命守将数)：1 级城即使多守将也只打 1 场（每场对 1 名守将）。
  const defenders = city
    ? state.generals.filter((g) => g.faction === city.owner && g.status === "idle" && g.cityId === city.id).length
    : 1;
  const total = wavesTotal ?? (kind === "field" || !city ? 1 : Math.max(1, Math.min(lv, defenders)));
  const curWave = Math.max(1, Math.min(total, Math.round(wave) || 1));
  const units = [
    ...buildBattleSide("att", att, 1, 1),
    ...buildBattleSide("def", def, bonus.hp, bonus.atk),
  ];
  const waveTag = total > 1 ? `第 ${curWave}/${total} 战 · ` : "";
  const title = kind === "field"
    ? `野战 · ${att.name} 遭遇 ${def.name}`
    : kind === "siege"
      ? `${waveTag}${att.name} 攻城 · ${hanjuCityName(cityId)}（城防 Lv${lv}）`
      : `${waveTag}${hanjuCityName(cityId)} 守城 · ${def.name} 迎战 ${att.name}`;
  return {
    id: `b${state.nextId++}`,
    kind,
    cityId,
    attackerId,
    defenderId,
    attackerName: att.name,
    defenderName: def.name,
    attackerFaction: att.faction,
    defenderFaction: def.faction,
    cityDefense: lv,
    wave: curWave,
    wavesTotal: total,
    attMul: { hp: 1, atk: 1 },
    defMul: bonus,
    units,
    round: 1,
    result: null,
    title,
    attWise: hanjuMakeWise(att),
    defWise: hanjuMakeWise(def),
    // 智将计谋 / 阵形按武将等级解锁（见 hanjuBattleCanCast / hanjuBattleCanSetFormation）。
    x: at?.x,
    y: at?.y,
  };
}

function sideName(b: HanjuBattleState, side: HanjuBattleSide): string {
  return side === "att" ? b.attackerName : b.defenderName;
}

function unitLabel(b: HanjuBattleState, u: HanjuBattleUnit): string {
  return u.kind === "general" ? u.name : `${sideName(b, u.side)}队杂兵`;
}

function battleSideOfPlayer(b: HanjuBattleState): HanjuBattleSide {
  return b.kind === "defend" ? "def" : "att";
}

function battleUnitSlot(u: HanjuBattleUnit): number {
  if (u.kind === "general") return 0;
  const m = /:s(\d+)$/.exec(u.key);
  return m ? clampNum(Number(m[1]) + 1, 1, HANJU_SQUAD_MAX) : 1;
}

/** 某单位当前阵形提供的攻击倍率 / 受到伤害倍率。 */
function formationUnitMod(b: HanjuBattleState, u: HanjuBattleUnit): { atk: number; hurt: number } {
  const ws = hanjuBattleWise(b, u.side);
  const fd = hanjuFormationDef(ws.formation);
  const idx = battleUnitSlot(u);
  return { atk: fd.attack[idx] ?? 1, hurt: fd.getHurt[idx] ?? 1 };
}

function cloneWise(ws: HanjuWiseState | undefined): HanjuWiseState | undefined {
  return ws
    ? { ...ws, skills: [...ws.skills], formations: [...ws.formations] }
    : undefined;
}

function cloneBattle(battle: HanjuBattleState): HanjuBattleState {
  return {
    ...battle,
    units: battle.units.map((u) => ({ ...u })),
    attWise: cloneWise(battle.attWise),
    defWise: cloneWise(battle.defWise),
    lastEvents: battle.lastEvents ? battle.lastEvents.map((e) => ({ ...e })) : undefined,
  };
}

/** 结算主将存亡与 24 回合上限。 */
function settleBattleResult(b: HanjuBattleState): HanjuBattleState {
  const attGen = b.units.find((u) => u.key === "att:gen");
  const defGen = b.units.find((u) => u.key === "def:gen");
  if (!attGen || !defGen) return b;
  if (defGen.hp <= 0) b.result = "att";
  else if (attGen.hp <= 0) b.result = "def";
  else if (b.round > 24) b.result = attGen.hp / attGen.maxHp >= defGen.hp / defGen.maxHp ? "att" : "def";
  return b;
}

/** 一轮普攻结算的核心（含阵形攻防倍率）；可跳过刚施放计谋的主将，并把计谋事件一并写进 lastEvents。 */
function runHanjuBattleRound(
  battle: HanjuBattleState,
  order: HanjuBattleOrder,
  rng: () => number,
  opts?: { skipActorKey?: string; presetEvents?: HanjuBattleEvent[] },
): HanjuBattleState {
  const b = cloneBattle(battle);
  b.lastOrder = order;
  if (battle.result) return b;
  const playerSide = battleSideOfPlayer(battle);
  const pmod = hanjuBattleOrderMod(order);
  const actors = b.units
    .filter((u) => u.hp > 0)
    .sort((a, c) => c.spd - a.spd || (a.side === c.side ? (a.kind === c.kind ? 0 : a.kind === "general" ? -1 : 1) : a.side === "att" ? -1 : 1));
  const events: HanjuBattleEvent[] = opts?.presetEvents ? opts.presetEvents.slice() : [];
  for (const actor of actors) {
    if (actor.hp <= 0 || (opts?.skipActorKey && actor.key === opts.skipActorKey)) continue;
    const foes = b.units.filter((u) => u.side !== actor.side && u.hp > 0);
    if (!foes.some((u) => u.kind === "general")) break;
    const soldiers = foes.filter((u) => u.kind === "soldier");
    const target = soldiers.length > 0
      ? soldiers[Math.floor(rng() * soldiers.length)]
      : foes.find((u) => u.kind === "general")!;
    if (!target) break;
    const atkMul = actor.side === playerSide ? pmod.atk : 1;
    const tgtDefMul = target.side === playerSide ? pmod.def : 1;
    const actorFm = formationUnitMod(b, actor);
    const targetFm = formationUnitMod(b, target);
    const crit = rng() < 0.08;
    const raw = (actor.atk * atkMul * actorFm.atk - target.def * tgtDefMul * 0.6) * targetFm.hurt * (0.86 + rng() * 0.28) * (crit ? 1.5 : 1);
    const dmg = Math.max(1, Math.round(raw));
    target.hp = Math.max(0, target.hp - dmg);
    const killed = target.hp <= 0;
    const an = actor.kind === "general" ? actor.name : `${sideName(b, actor.side)}队杂兵`;
    const tn = target.kind === "general" ? target.name : `${sideName(b, target.side)}队杂兵`;
    const text = `${an} ${crit ? "会心一击" : "攻击"} ${tn}，造成 ${dmg} 伤害${killed ? `，${target.kind === "general" ? `${tn} 败退` : `${tn} 倒下`}` : ""}`;
    events.push({
      actor: actor.key,
      actorSide: actor.side,
      actorKind: actor.kind,
      target: target.key,
      targetSide: target.side,
      targetKind: target.kind,
      dmg,
      crit,
      killed,
      hpAfter: target.hp,
      text,
      effect: "attack",
    });
  }
  b.lastEvents = events;
  b.round = battle.round + 1;
  return settleBattleResult(b);
}

/** 打一回合：按速度降序行动，普攻优先打敌方杂兵，杂兵打完再打主将。返回新的战斗状态（含 lastEvents 供演出）。 */
export function hanjuBattleRound(
  battle: HanjuBattleState,
  order: HanjuBattleOrder = "attack",
  rng: () => number = Math.random,
): HanjuBattleState {
  return runHanjuBattleRound(battle, order, rng);
}

/* ------------------------------ 智将：计谋 / 阵形 ------------------------------ */

export interface HanjuBattleActionCheck {
  ok: boolean;
  reason: string;
  cost: number;
}

/** 玩家方当前能否施放某计谋（供 UI 判断按钮可用状态）。 */
export function hanjuBattleCanCast(battle: HanjuBattleState, skillName: string): HanjuBattleActionCheck {
  const def = HANJU_WISE_SKILL_DEFS[skillName];
  const side = battleSideOfPlayer(battle);
  const ws = hanjuBattleWise(battle, side);
  const gen = battle.units.find((u) => u.key === `${side}:gen`);
  if (!def) return { ok: false, reason: "没有这个计谋", cost: 0 };
  if (!ws.wise || !ws.skills.includes(skillName)) return { ok: false, reason: "仅智将（智力高于武力）可用计谋", cost: def.cost };
  const wiseLevel = Math.max(1, Math.min(HANJU_LEVEL_MAX, Math.round(Number(ws.level) || Number(gen?.level) || 1)));
  if (wiseLevel < def.level) return { ok: false, reason: `武将 Lv${def.level} 解锁（当前 Lv${wiseLevel}）`, cost: def.cost };
  if (battle.result) return { ok: false, reason: "战斗已结束", cost: def.cost };
  if (!gen || gen.hp <= 0) return { ok: false, reason: "主将已败退", cost: def.cost };
  if (ws.mp < def.cost) return { ok: false, reason: `谋略点不足（需 ${def.cost}）`, cost: def.cost };
  if (def.kind === "heal") {
    const injured = battle.units.some((u) => u.side === side && u.hp > 0 && u.hp < u.maxHp);
    if (!injured) return { ok: false, reason: "我方无人受伤", cost: def.cost };
  }
  if (def.kind === "debuff") {
    const foeWise = hanjuBattleWise(battle, side === "att" ? "def" : "att");
    if (foeWise.taunted) return { ok: false, reason: "敌将已中嘲骂计", cost: def.cost };
  }
  return { ok: true, reason: "", cost: def.cost };
}

function runHanjuBattleCast(
  battle: HanjuBattleState,
  casterSide: HanjuBattleSide,
  skillName: string,
  rng: () => number,
): HanjuBattleState {
  const def = HANJU_WISE_SKILL_DEFS[skillName];
  if (!def) return battle;
  const b = cloneBattle(battle);
  if (b.result) return b;
  const casterWise = casterSide === "att" ? b.attWise! : b.defWise!;
  const foeSide: HanjuBattleSide = casterSide === "att" ? "def" : "att";
  const foeWise = foeSide === "att" ? b.attWise! : b.defWise!;
  const caster = b.units.find((u) => u.key === `${casterSide}:gen`)!;
  const foeGen = b.units.find((u) => u.key === `${foeSide}:gen`)!;
  if (!casterWise?.wise || !casterWise.skills.includes(skillName) || caster.hp <= 0) return battle;
  const casterLevel = Math.max(1, Math.min(HANJU_LEVEL_MAX, Math.round(Number(casterWise.level) || Number(caster.level) || 1)));
  if (casterLevel < def.level) return battle;
  if (casterWise.mp < def.cost) return battle;
  if (def.kind === "debuff" && foeWise?.taunted) return battle;
  if (def.kind === "heal" && !b.units.some((u) => u.side === casterSide && u.hp > 0 && u.hp < u.maxHp)) return battle;
  casterWise.mp = Math.max(0, casterWise.mp - def.cost);
  const ler = Math.max(1, Number(casterWise.ler) || 100);
  const events: HanjuBattleEvent[] = [];
  const casterName = caster.name;
  const before: Record<string, number> = {};
  b.units.forEach((u) => { before[u.key] = u.hp; });

  if (def.kind === "attack") {
    // 全体攻击计谋：按原版 Coef × 智力 折算，伤害随主将余兵比例略增；无视普攻防御，改受目标阵形「受到伤害倍率」影响。
    const targets = b.units.filter((u) => u.side === foeSide && u.hp > 0);
    for (const t of targets) {
      if (t.hp <= 0) continue;
      const fm = formationUnitMod(b, t);
      const raw = (def.coef * ler / 320) * (0.9 + rng() * 0.2) * fm.hurt * (1 + (caster.hp / Math.max(1, caster.maxHp)) * 0.4);
      const dmg = Math.max(1, Math.round(raw));
      t.hp = Math.max(0, t.hp - dmg);
      const killed = t.hp <= 0;
      const tn = t.kind === "general" ? t.name : `${sideName(b, t.side)}队杂兵`;
      events.push({
        actor: caster.key,
        actorSide: casterSide,
        actorKind: "general",
        target: t.key,
        targetSide: t.side,
        targetKind: t.kind,
        dmg,
        crit: false,
        killed,
        hpAfter: t.hp,
        effect: "skill",
        skill: skillName,
        text: `${casterName} 施放 ${skillName}（${def.property}攻）！${tn} 损失 ${dmg} 兵力${killed ? `，${t.kind === "general" ? `${tn} 败退` : `${tn} 倒下`}` : ""}`,
      });
    }
  } else if (def.kind === "heal") {
    const heal = Math.max(1, Math.round((def.coef * ler) / 320));
    for (const t of b.units.filter((u) => u.side === casterSide && u.hp > 0)) {
      if (t.hp >= t.maxHp) continue;
      const actual = Math.min(heal, t.maxHp - t.hp);
      t.hp += actual;
      const tn = t.kind === "general" ? t.name : `${sideName(b, t.side)}队杂兵`;
      events.push({
        actor: caster.key,
        actorSide: casterSide,
        actorKind: "general",
        target: t.key,
        targetSide: t.side,
        targetKind: t.kind,
        dmg: actual,
        crit: false,
        killed: false,
        hpAfter: t.hp,
        effect: "heal",
        skill: skillName,
        text: `${casterName} 施放 ${skillName}，${tn} 回复 ${actual} 兵力`,
      });
    }
  } else {
    // 嘲骂计：挑衅敌主将，本场攻击、防御下降两成（每方每场一次）。
    foeWise.taunted = true;
    const beforeAtk = foeGen.atk;
    const beforeDef = foeGen.def;
    foeGen.atk = Math.max(1, Math.round(foeGen.atk * 0.8));
    foeGen.def = Math.max(1, Math.round(foeGen.def * 0.8));
    events.push({
      actor: caster.key,
      actorSide: casterSide,
      actorKind: "general",
      target: foeGen.key,
      targetSide: foeGen.side,
      targetKind: "general",
      dmg: 0,
      crit: false,
      killed: false,
      hpAfter: foeGen.hp,
      effect: "debuff",
      skill: skillName,
      text: `${casterName} 施放 嘲骂计，${foeGen.name} 被激怒乱了方寸：攻击 ${beforeAtk}→${foeGen.atk}、防御 ${beforeDef}→${foeGen.def}`,
    });
  }
  b.lastSkill = skillName;
  b.lastEvents = events;
  // 计谋已造成致命伤（敌主将败退）则直接结算，不再普攻。
  if (foeGen.hp <= 0 || caster.hp <= 0) {
    b.lastOrder = "skill";
    b.round = battle.round + 1;
    return settleBattleResult(b);
  }
  // 施术主将本回合不普攻，其余单位照常行动；回合数 +1。
  const after = runHanjuBattleRound(b, "attack", rng, { skipActorKey: caster.key, presetEvents: events });
  after.lastOrder = "skill";
  after.lastSkill = skillName;
  // runHanjuBattleRound 以 presetEvents 为起点，lastEvents 已是「计谋事件 + 其余单位普攻事件」。
  return after;
}

/** 玩家方施放计谋（非法时原样返回）。 */
export function hanjuBattleCast(
  battle: HanjuBattleState,
  skillName: string,
  rng: () => number = Math.random,
): HanjuBattleState {
  return runHanjuBattleCast(battle, battleSideOfPlayer(battle), skillName, rng);
}

/** 玩家方当前能否变阵（需智将、阵形可用且谋略点足够）。 */
export function hanjuBattleCanSetFormation(battle: HanjuBattleState, formationName: string): HanjuBattleActionCheck {
  const side = battleSideOfPlayer(battle);
  const ws = hanjuBattleWise(battle, side);
  const def = HANJU_FORMATIONS.find((f) => f.name === formationName);
  if (!def) return { ok: false, reason: "没有这个阵形", cost: 0 };
  if (!ws.wise) return { ok: false, reason: "仅智将（智力高于武力）可变阵", cost: def.cost };
  if (battle.result) return { ok: false, reason: "战斗已结束", cost: def.cost };
  const wiseLevel = Math.max(1, Math.min(HANJU_LEVEL_MAX, Math.round(Number(ws.level) || 1)));
  if (wiseLevel < def.level) return { ok: false, reason: `武将 Lv${def.level} 解锁（当前 Lv${wiseLevel}）`, cost: def.cost };
  if (!ws.formations.includes(formationName)) return { ok: false, reason: "尚未习得此阵", cost: def.cost };
  if (ws.formation === formationName) return { ok: false, reason: "已在此阵", cost: def.cost };
  if (ws.mp < def.cost) return { ok: false, reason: `谋略点不足（需 ${def.cost}）`, cost: def.cost };
  return { ok: true, reason: "", cost: def.cost };
}

function runHanjuSetFormation(battle: HanjuBattleState, side: HanjuBattleSide, formationName: string): HanjuBattleState {
  const def = HANJU_FORMATIONS.find((f) => f.name === formationName);
  if (!def) return battle;
  const b = cloneBattle(battle);
  if (b.result) return b;
  const ws = side === "att" ? b.attWise : b.defWise;
  const gen = b.units.find((u) => u.key === `${side}:gen`);
  if (!ws?.wise || !gen || gen.hp <= 0 || ws.formation === formationName || ws.mp < def.cost) return battle;
  const wiseLevel = Math.max(1, Math.min(HANJU_LEVEL_MAX, Math.round(Number(ws.level) || Number(gen.level) || 1)));
  if (wiseLevel < def.level) return battle;
  ws.mp = Math.max(0, ws.mp - def.cost);
  ws.formation = formationName;
  b.lastFormation = formationName;
  b.lastEvents = [{
    actor: gen.key,
    actorSide: side,
    actorKind: "general",
    target: gen.key,
    targetSide: side,
    targetKind: "general",
    dmg: 0,
    crit: false,
    killed: false,
    hpAfter: gen.hp,
    effect: "debuff",
    text: `${gen.name} 变阵：${formationName}——${def.note}（谋略点 -${def.cost}，余 ${ws.mp}）`,
  }];
  return b;
}

/** 玩家方变阵（消耗谋略点，不推进回合；非法时原样返回）。 */
export function hanjuBattleSetFormation(battle: HanjuBattleState, formationName: string): HanjuBattleState {
  return runHanjuSetFormation(battle, battleSideOfPlayer(battle), formationName);
}

/** 无人值守自动战斗里智将的计谋选择：优先治疗残血，其次用最高伤害计谋，偶尔挑衅。 */
function pickAutoWiseSkill(battle: HanjuBattleState, side: HanjuBattleSide, rng: () => number): string | null {
  const ws = hanjuBattleWise(battle, side);
  if (!ws.wise || ws.mp <= 0 || !ws.skills.length) return null;
  const gen = battle.units.find((u) => u.key === `${side}:gen`);
  if (!gen || gen.hp <= 0) return null;
  const injured = battle.units.some((u) => u.side === side && u.hp > 0 && u.hp < u.maxHp);
  const can = (n: string) => {
    const d = HANJU_WISE_SKILL_DEFS[n];
    const lv = Math.max(1, Math.min(HANJU_LEVEL_MAX, Math.round(Number(ws.level) || Number(gen.level) || 1)));
    return Boolean(d) && ws.skills.includes(n) && d.level <= lv && ws.mp >= d.cost;
  };
  if (injured && can("赤心计") && rng() < 0.55) return "赤心计";
  const foeSide: HanjuBattleSide = side === "att" ? "def" : "att";
  const foeWise = hanjuBattleWise(battle, foeSide);
  if (!foeWise.taunted && can("嘲骂计") && rng() < 0.22) return "嘲骂计";
  for (const name of ["落木计", "炼火计", "水途计"]) {
    if (can(name) && rng() < 0.62) return name;
  }
  return null;
}

/** 一场战斗打完后的双方主将余兵 / 余兵数（未除城防倍率前的原始值）。 */
export function hanjuBattleSurvivors(b: HanjuBattleState): {
  att: { hp: number; soldiers: number };
  def: { hp: number; soldiers: number };
} {
  const pick = (side: HanjuBattleSide, mul: number) => {
    const gen = b.units.find((u) => u.key === `${side}:gen`);
    const soldiers = b.units.filter((u) => u.side === side && u.kind === "soldier" && u.hp > 0).length;
    return { hp: Math.max(0, Math.round((gen?.hp ?? 0) / (mul || 1))), soldiers };
  };
  return { att: pick("att", b.attMul.hp), def: pick("def", b.defMul.hp) };
}

/** 无人值守的自动战斗（AI 攻城 / AI 互攻）：循环打到分出胜负。 */
export function hanjuAutoBattle(attacker: HanjuGeneral, defender: HanjuGeneral, cityDefense: number, rng: () => number): HanjuBattleResult {
  const lv = cityDefense > 0 ? clampNum(cityDefense, 1, HANJU_MAX_DEFENSE) : 0;
  const bonus = lv > 0 ? hanjuCityDefBonus(lv) : { hp: 1, atk: 1 };
  let units = [
    ...buildBattleSide("att", attacker, 1, 1),
    ...buildBattleSide("def", defender, bonus.hp, bonus.atk),
  ];
  let battle: HanjuBattleState = {
    id: "auto",
    kind: "field",
    cityId: null,
    attackerId: attacker.id,
    defenderId: defender.id,
    attackerName: attacker.name,
    defenderName: defender.name,
    attackerFaction: attacker.faction,
    defenderFaction: defender.faction,
    cityDefense: lv,
    attMul: { hp: 1, atk: 1 },
    defMul: bonus,
    units,
    round: 1,
    result: null,
    title: "",
    attWise: hanjuMakeWise(attacker),
    defWise: hanjuMakeWise(defender),
  };
  // 智将自动战斗：先按谋略点摆一个阵，再在回合中有概率施放 5 级内计谋。
  for (const side of ["att", "def"] as HanjuBattleSide[]) {
    const ws = hanjuBattleWise(battle, side);
    if (!ws.wise || ws.mp < 8) continue;
    const choices = HANJU_FORMATIONS.filter((f) => f.cost > 0 && f.cost <= ws.mp && f.level <= (ws.level ?? 1) && ws.formations.includes(f.name));
    if (choices.length && rng() < 0.7) {
      const pick = choices[Math.floor(rng() * choices.length)];
      battle = runHanjuSetFormation(battle, side, pick.name);
    }
  }
  let result: HanjuBattleResult = "att";
  for (let i = 0; i < 26; i++) {
    if (battle.result) { result = battle.result; break; }
    const attSkill = pickAutoWiseSkill(battle, "att", rng);
    const defSkill = pickAutoWiseSkill(battle, "def", rng);
    if (attSkill && defSkill) {
      const side: HanjuBattleSide = rng() < 0.5 ? "att" : "def";
      battle = runHanjuBattleCast(battle, side, side === "att" ? attSkill : defSkill, rng);
    } else if (attSkill) {
      battle = runHanjuBattleCast(battle, "att", attSkill, rng);
    } else if (defSkill) {
      battle = runHanjuBattleCast(battle, "def", defSkill, rng);
    } else {
      battle = hanjuBattleRound(battle, "attack", rng);
    }
    if (battle.result) { result = battle.result; break; }
  }
  if (!battle.result) {
    const a = battle.units.find((u) => u.key === "att:gen")!;
    const d = battle.units.find((u) => u.key === "def:gen")!;
    result = a.hp / a.maxHp >= d.hp / d.maxHp ? "att" : "def";
  }
  // 把余兵写回
  const surv = hanjuBattleSurvivors(battle);
  attacker.hp = Math.max(result === "att" ? 1 : 0, Math.min(attacker.maxHp, surv.att.hp));
  attacker.soldiers = clampNum(surv.att.soldiers, 0, HANJU_SQUAD_MAX);
  defender.hp = Math.max(result === "def" ? 1 : 0, Math.min(defender.maxHp, surv.def.hp));
  defender.soldiers = clampNum(surv.def.soldiers, 0, HANJU_SQUAD_MAX);
  return result;
}

/* ------------------------------ 下野 / 城池易主 ------------------------------ */

/** 武将战败（或解雇）：成为在野，月末庆典可能加入其他城；战败下野等级降 1 级（最低 Lv1）。 */
function defeatGeneral(s: HanjuState, g: HanjuGeneral, demote = true) {
  const prev = g.faction;
  if (prev !== "wander") g.lastFaction = prev;
  if (demote) {
    const before = clampNum(Math.round(Number(g.level) || 1), 1, HANJU_LEVEL_MAX);
    hanjuDemoteGeneral(g);
    if (g.level < before) pushLog(s, `${g.name} 战败下野，等级 Lv${before}→Lv${g.level}（兵力/攻防下调）`, "bad");
  }
  g.faction = "wander";
  g.status = "wander";
  g.defeatedMonth = s.month;
  g.hp = Math.max(0, g.hp);
}

/** 城战总场次 = min(城防等级, 城中待命守将数)；1 级城无论城内多少守将都只打 1 场。 */
function cityBattleWaves(s: HanjuState, city: HanjuCityState): number {
  const lv = clampNum(city.defense, 1, HANJU_MAX_DEFENSE);
  const defenders = s.generals.filter((g) => g.faction === city.owner && g.status === "idle" && g.cityId === city.id).length;
  return Math.max(1, Math.min(lv, defenders));
}

/** 武将出城 / 守城战前：用城中预备兵士自动补满 4 个杂兵位。 */
function autoRefillFromReserve(city: HanjuCityState | undefined, g: HanjuGeneral): number {
  if (!city || g.soldiers >= HANJU_SQUAD_MAX) return 0;
  const reserve = Math.max(0, Math.round(Number(city.reserve) || 0));
  const take = Math.min(HANJU_SQUAD_MAX - g.soldiers, reserve);
  if (take <= 0) return 0;
  g.soldiers += take;
  city.reserve = reserve - take;
  return take;
}

/** 用预备兵士补兵并写军情（when: 出城前 / 守城战前）。 */
function refillFromReserveAndLog(s: HanjuState, city: HanjuCityState | undefined, g: HanjuGeneral, when: string): number {
  const refilled = autoRefillFromReserve(city, g);
  if (city && refilled > 0) {
    pushLog(s, `${g.name} ${when}自 ${hanjuCityName(city.id)} 预备兵士补足 ${refilled} 名杂兵`, "info");
  }
  return refilled;
}

/** 构造城战某一场：守将该场战前自动用城中预备兵士补满 4 个杂兵位。 */
function buildCityBattle(
  s: HanjuState,
  kind: "siege" | "defend",
  att: HanjuGeneral,
  city: HanjuCityState,
  wave: number,
  waves: number,
  def: HanjuGeneral,
): HanjuBattleState {
  refillFromReserveAndLog(s, city, def, "守城战前");
  const pos = { x: HANJU_CITY_BY_ID[city.id]?.x ?? 0, y: HANJU_CITY_BY_ID[city.id]?.y ?? 0 };
  return hanjuMakeBattle(s, kind, att.id, def.id, city.id, pos, wave, waves);
}

/**
 * 攻方占领城池：易主、城防 -1（最低 1）、攻将入城驻守；
 * 敌我双方攻城胜利都不收降将——城破时原守将（含尚未出战的）全部下野。
 */
function captureCity(s: HanjuState, city: HanjuCityState, attacker: HanjuGeneral, march: HanjuMarch | null) {
  const oldOwner = city.owner;
  // 城破：原势力仍驻此城的武将全部下野
  for (const g of s.generals) {
    if (g.faction === oldOwner && g.status === "idle" && g.cityId === city.id) defeatGeneral(s, g);
  }
  city.owner = attacker.faction;
  city.defense = Math.max(1, city.defense - 1);
  city.incomeMul = 1;
  city.recruitLeft = city.owner === "player" ? hanjuRecruitCap(city.defense) : 0;
  city.reserve = 0;
  city.fortified = false;
  if (march) removeMarch(s, march.id);
  attacker.status = "idle";
  attacker.cityId = city.id;
  attacker.hp = Math.max(1, attacker.hp);
  pushLog(s, `${hanjuFactionName(attacker.faction)} ${attacker.name} 攻占 ${hanjuCityName(city.id)}（城防降至 Lv${city.defense}）`, attacker.faction === "player" ? "good" : "bad");
  if (attacker.faction === "player") {
    s.stat = s.stat ?? { won: 0, lost: 0, captured: 0, months: 0 };
    s.stat.captured += 1;
  }
}

function checkEnd(s: HanjuState) {
  if (s.status !== "playing") return;
  const owned = s.cities.filter((c) => c.owner === "player").length;
  if (owned >= s.cities.length) {
    s.status = "won";
    pushLog(s, "九城一统！半熟军 占满荆州九城，半熟英雄 通关！", "good");
    s.pendingBattle = null;
    s.festival = null;
    s.domestic = null;
    s.marches = [];
    for (const g of s.generals) {
      if (g.faction === "player" && g.status === "march") g.status = "idle";
    }
  } else if (owned === 0) {
    s.status = "lost";
    pushLog(s, "半熟军 失去了全部城池……本期半熟英雄 落幕。", "bad");
    s.pendingBattle = null;
    s.festival = null;
    s.domestic = null;
  }
}

/* ------------------------------ 玩家指令：派遣 ------------------------------ */

export interface HanjuDispatchResult {
  ok: boolean;
  state: HanjuState;
  message: string;
}

/** 派遣：我方待命武将 → 目标城池（沿官道最短路匀速行军；目标非我方城则到城下攻城）。 */
export function hanjuDispatch(state: HanjuState, generalId: string, targetCityId: string): HanjuDispatchResult {
  if (state.status !== "playing" || state.pendingBattle || state.festival || state.domestic) {
    return { ok: false, state, message: "当前无法下达派遣指令" };
  }
  const s = cloneState(state);
  const g = hanjuGeneral(s, generalId);
  if (!g || g.faction !== "player") return { ok: false, state, message: "只能派遣我方武将" };
  if (g.status !== "idle") return { ok: false, state, message: `${g.name} 正在行军中` };
  const from = g.cityId;
  if (!hanjuCity(s, from) || !hanjuCity(s, targetCityId)) return { ok: false, state, message: "目标城池无效" };
  if (from === targetCityId) return { ok: false, state, message: "已在该城驻守" };
  const path = hanjuPath(from, targetCityId);
  if (!path || path.length < 2) return { ok: false, state, message: "没有可走的官道" };
  // 出城前：城中预备兵士自动补满该将的 4 个杂兵位
  refillFromReserveAndLog(s, hanjuCity(s, from), g, "出城前");
  s.marches.push({
    id: `m${s.nextId++}`,
    generalId: g.id,
    faction: "player",
    path,
    departAt: s.clock,
    leg: 1,
    targetCityId,
  });
  g.status = "march";
  const target = hanjuCity(s, targetCityId)!;
  const enemy = target.owner !== "player";
  pushLog(
    s,
    `派遣：${g.name} 自 ${hanjuCityName(from)} ${enemy ? "出兵" : "移防"} ${hanjuCityName(targetCityId)}（${path.map((p) => hanjuCityName(p)).join("→")}，约 ${Math.round(hanjuMarchDuration(path) / 1000)} 秒）`,
    "info",
  );
  return { ok: true, state: s, message: `${g.name} 已向 ${hanjuCityName(targetCityId)} 进发` };
}

/* ------------------------------ AI 行动 ------------------------------ */

/** 敌方因派遣导致城中无将（空城）时：城防随机刷新一名武将入城驻守。 */
function refillEmptyEnemyCity(s: HanjuState, cityId: string): HanjuGeneral | null {
  const city = hanjuCity(s, cityId);
  if (!city || !city.owner.startsWith("c:")) return null;
  const remaining = s.generals.filter((g) => g.faction === city.owner && g.status === "idle" && g.cityId === cityId);
  if (remaining.length > 0) return null;
  const used = new Set(s.generals.map((g) => g.name));
  const fresh = (s.pool ?? []).filter((c) => c && c.name && !used.has(c.name));
  if (fresh.length === 0) return null;
  const ng = makeGeneral(s, fresh[randInt(s, fresh.length)], city.owner, cityId, HANJU_SQUAD_MAX);
  s.generals.push(ng);
  pushLog(s, `${hanjuCityName(cityId)} 守将尽出、城防空虚，${ng.name} 应召入城驻守`, "info");
  return ng;
}

/**
 * 敌方 AI：各势力按冷却主动出兵。
 * 旧版只在 2 将以上时以 60% 出兵、1 将时约 12%，且偏爱空城/弱城，显得保守；
 * 新版缩短冷却、提高出兵率，允许 1 将守城也出征（由空城刷将兜底），并更愿意远征与进攻玩家城池。
 */
function runAi(s: HanjuState) {
  if (!s.aiNext || typeof s.aiNext !== "object") s.aiNext = {};
  const factions = new Set<string>();
  for (const c of s.cities) if (c.owner.startsWith("c:")) factions.add(c.owner);
  for (const faction of factions) {
    const readyAt = Number(s.aiNext[faction] ?? 0);
    if (s.clock < readyAt) continue;
    const myCityIds = new Set(s.cities.filter((c) => c.owner === faction).map((c) => c.id));
    const idle = s.generals.filter((g) => g.faction === faction && g.status === "idle" && myCityIds.has(g.cityId));
    if (!idle.length) {
      s.aiNext[faction] = s.clock + HANJU_AI_COOLDOWN;
      continue;
    }
    // 每次思考后进入冷却（约 11–17 秒，城池越多摊子越大、冷却略增，避免一家独大后无限爆兵）
    const cityCount = myCityIds.size;
    s.aiNext[faction] = s.clock + HANJU_AI_COOLDOWN + randInt(s, 6000) + Math.max(0, cityCount - 1) * 2200;
    // 出兵率：1 将 28% / 2 将 52% / 3 将以上 78%（旧版 1 将约 12%、2 将 48% 且冷却更长）
    // 占城越多越保守（每多 1 城出兵率 ×约 0.68），让敌方多势力长期割据、不至於两个月内统一
    const baseChance = idle.length >= 3 ? 0.78 : idle.length >= 2 ? 0.52 : 0.28;
    const chance = baseChance / (1 + 0.45 * Math.max(0, cityCount - 1));
    if (nextRand(s) > chance) continue;

    // 优先从「城中还有别的待命守将」的城池抽将（留守仍有将、不空城）；
    // 没有余将时才让独守将出征（其中约四成选择按兵不动），独守将出征导致空城会触发城防刷将。
    const byCity = new Map<string, HanjuGeneral[]>();
    for (const g of idle) {
      const list = byCity.get(g.cityId) ?? [];
      list.push(g);
      byCity.set(g.cityId, list);
    }
    const spare: HanjuGeneral[] = [];
    const loners: HanjuGeneral[] = [];
    for (const list of byCity.values()) {
      const usable = list.filter((g) => !(g.soldiers <= 0 && g.hp < g.maxHp * 0.3));
      if (usable.length === 0) continue;
      if (usable.length >= 2) spare.push(...usable);
      else loners.push(usable[0]);
    }
    if (spare.length === 0 && loners.length > 0 && nextRand(s) < 0.4) continue;
    const poolGens = spare.length > 0 ? spare : loners;
    if (poolGens.length === 0) continue;
    const gen = poolGens[randInt(s, poolGens.length)];
    const fromCityId = gen.cityId;

    let best: { id: string; score: number } | null = null;
    for (const t of s.cities) {
      if (t.owner === gen.faction) continue;
      const path = hanjuPath(fromCityId, t.id);
      if (!path || path.length < 2) continue;
      const defenders = s.generals.filter((g) => g.faction === t.owner && g.status === "idle" && g.cityId === t.id).length;
      let score = defenders * 230 + t.defense * 85 + hanjuPathLength(path) * 0.22 + nextRand(s) * 160;
      // 优先啃弱城/空城、邻近城；对玩家城池略加权（+60）：玩家有 2–3 将驻守时先扩张互攻，玩家调走守将或城防空虚时才会被盯上
      if (t.owner === HANJU_PLAYER) score += 60;
      if (!best || score < best.score) best = { id: t.id, score };
    }
    if (!best) continue;
    const path = hanjuPath(fromCityId, best.id);
    if (!path) continue;
    // AI 出兵前同样用出发城预备兵士补满杂兵位
    autoRefillFromReserve(hanjuCity(s, fromCityId), gen);
    s.marches.push({
      id: `m${s.nextId++}`,
      generalId: gen.id,
      faction: gen.faction,
      path,
      departAt: s.clock,
      leg: 1,
      targetCityId: best.id,
    });
    gen.status = "march";
    pushLog(s, `${hanjuFactionName(gen.faction)} ${gen.name} 自 ${hanjuCityName(fromCityId)} 出兵 ${hanjuCityName(best.id)}`, "bad");
    // 该城因这次派遣而空城 → 城防随机刷新一名武将
    refillEmptyEnemyCity(s, fromCityId);
  }
}

/* ------------------------------ 行军事件处理 ------------------------------ */

/** 处理抵达城池（返 true 表示已被战斗 / 事件阻塞）。 */
function resolveArrivals(s: HanjuState): boolean {
  const marches = s.marches.slice();
  for (const march of marches) {
    let guard = 0;
    while (guard++ < 10) {
      if (march.leg >= march.path.length) break;
      const arriveAt = march.departAt + (hanjuPathLength(march.path.slice(0, march.leg + 1)) / HANJU_SPEED) * 1000;
      if (s.clock < arriveAt) break;
      const cityId = march.path[march.leg];
      const city = hanjuCity(s, cityId);
      const gen = hanjuGeneral(s, march.generalId);
      if (!city || !gen) { removeMarch(s, march.id); break; }
      const isDest = cityId === march.targetCityId;
      if (!isDest) {
        // 途经城池（无论归属）：只借道通行、不截断路线，因此跨越多城的官道都能一路抵达目标城
        march.leg += 1;
        continue;
      }
      if (city.owner === march.faction) {
        // 抵达己方城池：入城驻守
        gen.status = "idle";
        gen.cityId = cityId;
        removeMarch(s, march.id);
        if (gen.faction === "player") pushLog(s, `${gen.name} 抵达 ${hanjuCityName(cityId)}，入城驻守`, "good");
        break;
      }
      // 抵达目标敌城 → 在该城攻城
      march.path = march.path.slice(0, march.leg);
      march.leg = march.leg; // path.length === leg
      if (march.faction === "player") {
        const defenders = s.generals.filter((g) => g.faction === city.owner && g.status === "idle" && g.cityId === cityId);
        if (defenders.length === 0) {
          captureCity(s, city, gen, march);
          checkEnd(s);
          return s.status !== "playing";
        }
        // 城战场次 = min(城防等级, 守将数)：1 级城无论多少守将都只打 1 场；城破时未出战守将一并下野
        s.pendingBattle = buildCityBattle(s, "siege", gen, city, 1, cityBattleWaves(s, city), defenders[0]);
        return true;
      }
      // AI 攻城（含攻打玩家城池）
      aiAttackCity(s, march, city, gen);
      if (s.pendingBattle) return true;
      if (s.status !== "playing") return true;
      break;
    }
  }
  return false;
}

function aiAttackCity(s: HanjuState, march: HanjuMarch, city: HanjuCityState, attacker: HanjuGeneral) {
  const owner = city.owner;
  const defenders = s.generals.filter((g) => g.faction === owner && g.status === "idle" && g.cityId === city.id);
  if (defenders.length === 0) {
    captureCity(s, city, attacker, march);
    checkEnd(s);
    return;
  }
  // 战斗场次 = min(城防等级, 守将数)：1 级城即使多将也只打 1 场，战败则全城守将下野
  const waves = cityBattleWaves(s, city);
  if (owner === "player") {
    // 玩家守城：交给玩家操作（守方带城防加成；守将战前自动用预备兵士补满杂兵位，首战）
    s.pendingBattle = buildCityBattle(s, "defend", attacker, city, 1, waves, defenders[0]);
    return;
  }
  // AI 对 AI：自动结算，最多打 waves 场（每场 1 名守将，战败下野；全部击破或场次用完则城陷、余将下野）
  const rng = () => nextRand(s);
  let fought = 0;
  for (let i = 0; i < waves; i++) {
    const def = defenders[i];
    if (!def || attacker.hp <= 0) break;
    autoRefillFromReserve(city, def);
    fought += 1;
    const result = hanjuAutoBattle(attacker, def, city.defense, rng);
    if (result === "att") {
      defeatGeneral(s, def);
      pushLog(s, `${hanjuFactionName(attacker.faction)} ${attacker.name} 击败 ${hanjuFactionName(owner)} ${def.name}`, "info");
    } else {
      removeMarch(s, march.id);
      defeatGeneral(s, attacker);
      pushLog(s, `${hanjuFactionName(owner)} ${def.name} 守住 ${hanjuCityName(city.id)}，击退 ${attacker.name}`, "info");
      checkEnd(s);
      return;
    }
  }
  if (fought > 0 && attacker.hp > 0) {
    captureCity(s, city, attacker, march);
  } else {
    removeMarch(s, march.id);
    defeatGeneral(s, attacker);
  }
  checkEnd(s);
}

/**
 * 野外遭遇：
 *  - 我方行军中武将与敌方行军武将距离 < HANJU_ENCOUNTER_DIST → 交给玩家操作的野战（优先拦截）；
 *  - 敌方与敌方不同势力的行军武将互相遭遇 → 自动触发野战（无人值守结算，败者下野、胜者继续行军）。
 */
function checkEncounters(s: HanjuState): boolean {
  if (s.pendingBattle) return true;
  const mine = s.marches.filter((m) => m.faction === "player");
  for (const pm of mine) {
    const pg = hanjuGeneral(s, pm.generalId);
    if (!pg || pg.status !== "march") continue;
    const pp = hanjuMarchPosition(pm.path, pm.departAt, s.clock);
    for (const em of s.marches) {
      if (em.faction === "player") continue;
      const eg = hanjuGeneral(s, em.generalId);
      if (!eg) continue;
      const ep = hanjuMarchPosition(em.path, em.departAt, s.clock);
      const dd = Math.hypot(pp.x - ep.x, pp.y - ep.y);
      if (dd < HANJU_ENCOUNTER_DIST) {
        s.pendingBattle = hanjuMakeBattle(s, "field", pg.id, eg.id, null, { x: (pp.x + ep.x) / 2, y: (pp.y + ep.y) / 2 });
        pushLog(s, `野外遭遇：${pg.name} 撞上 ${hanjuFactionName(eg.faction)} ${eg.name}！`, "info");
        return true;
      }
    }
  }
  // 野外敌方互相遭遇：战场按行军路径两两检查不同势力，自动结算野战。
  for (let i = 0; i < s.marches.length; i++) {
    const am = s.marches[i];
    if (!am || am.faction === "player") continue;
    const ag = hanjuGeneral(s, am.generalId);
    if (!ag || ag.status !== "march") continue;
    const ap = hanjuMarchPosition(am.path, am.departAt, s.clock);
    for (let j = i + 1; j < s.marches.length; j++) {
      const bm = s.marches[j];
      if (!bm || bm.faction === "player" || bm.faction === am.faction) continue;
      const bg = hanjuGeneral(s, bm.generalId);
      if (!bg || bg.status !== "march") continue;
      const bp = hanjuMarchPosition(bm.path, bm.departAt, s.clock);
      const dd = Math.hypot(ap.x - bp.x, ap.y - bp.y);
      if (dd >= HANJU_ENCOUNTER_DIST) continue;
      const rng = () => nextRand(s);
      const res = hanjuAutoBattle(ag, bg, 0, rng);
      const winner = res === "att" ? ag : bg;
      const loser = res === "att" ? bg : ag;
      const loserMarch = res === "att" ? bm : am;
      removeMarch(s, loserMarch.id);
      defeatGeneral(s, loser);
      pushLog(
        s,
        `野外遭遇（敌方互战）：${hanjuFactionName(winner.faction)} ${winner.name} 击败 ${hanjuFactionName(loser.faction)} ${loser.name}`,
        "info",
      );
      // 本步已处理一桩敌方互战，避免继续使用可能失效的 march 引用；下个 50ms 步再检查其余。
      return s.status !== "playing";
    }
  }
  return false;
}

/* ------------------------------ 月度推进 ------------------------------ */

function stepOnce(s: HanjuState, ms: number): HanjuState {
  s.clock += ms;
  if (s.clock >= s.nextAiAt) {
    s.nextAiAt = s.clock + HANJU_AI_INTERVAL;
    runAi(s);
  }
  if (resolveArrivals(s)) return s;
  if (checkEncounters(s)) return s;
  if (s.clock >= HANJU_MONTH_MS) {
    s.clock = HANJU_MONTH_MS;
    startFestival(s);
  }
  return s;
}

/** 推进模拟：只在地图进行中（无待操作战斗 / 庆典 / 内政）生效。 */
export function hanjuStep(state: HanjuState, dtMs: number): HanjuState {
  if (state.status !== "playing" || state.pendingBattle || state.festival || state.domestic) return state;
  const total = Math.max(0, Math.min(Number(dtMs) || 0, 5000));
  if (total <= 0) return state;
  let cur = cloneState(state);
  let remain = total;
  let guard = 0;
  while (remain > 0 && guard++ < 200) {
    if (cur.status !== "playing" || cur.pendingBattle || cur.festival || cur.domestic) break;
    const step = Math.min(HANJU_STEP_MS, remain);
    remain -= step;
    cur = stepOnce(cur, step);
  }
  return cur;
}

/* ------------------------------ 战果结算 ------------------------------ */

function writeBackGeneral(g: HanjuGeneral, b: HanjuBattleState, side: HanjuBattleSide) {
  const gen = b.units.find((u) => u.key === `${side}:gen`);
  const mul = side === "att" ? b.attMul.hp : b.defMul.hp;
  const soldiers = b.units.filter((u) => u.side === side && u.kind === "soldier" && u.hp > 0).length;
  if (gen) g.hp = clampNum(Math.round(gen.hp / (mul || 1)), 0, g.maxHp);
  g.soldiers = clampNum(soldiers, 0, HANJU_SQUAD_MAX);
}

/**
 * 玩家战斗结束（battle.result 已定）后结算：写回余兵、处理败将下野 / 城破易主 / 连续守将 / 撤退回城。
 * 若城破后还有下一名守将，会直接开启下一场 pendingBattle（返回的 state 仍含 pendingBattle）。
 */
export function hanjuAfterBattle(state: HanjuState): HanjuState {
  const src = state.pendingBattle;
  if (!src || !src.result) return state;
  const s = cloneState(state);
  const b = s.pendingBattle!;
  const att = hanjuGeneral(s, b.attackerId);
  const def = hanjuGeneral(s, b.defenderId);
  if (!att || !def) {
    s.pendingBattle = null;
    return s;
  }
  writeBackGeneral(att, b, "att");
  writeBackGeneral(def, b, "def");
  s.stat = s.stat ?? { won: 0, lost: 0, captured: 0, months: 0 };
  const result = b.result;
  const city = b.cityId ? hanjuCity(s, b.cityId) : undefined;
  const marchOfAtt = s.marches.find((m) => m.generalId === att.id);
  const marchOfDef = s.marches.find((m) => m.generalId === def.id);
  const reward: HanjuBattleReward = {
    battleId: b.id,
    title: b.title,
    cityIncome: 0,
    exp: 0,
    levelUps: [],
    demotions: [],
    coinsTotal: 0,
  };
  const awardExp = (g: HanjuGeneral, amount: number) => {
    if (amount <= 0) return;
    const r = hanjuGainGeneralExp(g, amount);
    reward.exp += amount;
    if (r.to > r.from) {
      reward.levelUps.push({ name: g.name, from: r.from, to: r.to });
      pushLog(s, `${g.name} 获得 ${amount} 经验，升至 Lv${r.to}（兵力/攻防提升）`, "good");
    }
  };
  const demoteTracked = (g: HanjuGeneral) => {
    const from = clampNum(Math.round(Number(g.level) || 1), 1, HANJU_LEVEL_MAX);
    defeatGeneral(s, g);
    if (g.level < from) reward.demotions.push({ name: g.name, from, to: g.level });
  };
  /** 攻城 / 守城胜利：立即结算该城本月城收入（半熟币）入账。 */
  const settleCityIncome = (target: HanjuCityState) => {
    const income = hanjuCityMonthlyIncome(s, target.id);
    s.coins += income;
    reward.cityIncome += income;
    reward.coinsTotal += income;
    pushLog(s, `${hanjuCityName(target.id)} 胜利结算城收入 +${income} 半熟币（现有 ${s.coins}）`, "good");
  };

  if (b.kind === "field") {
    // 我方（att）在野外撞上敌方（def）
    if (result === "att") {
      s.stat.won += 1;
      awardExp(att, HANJU_VICTORY_EXP_FIELD);
      if (marchOfDef) removeMarch(s, marchOfDef.id);
      pushLog(s, `野战：${att.name} 击败 ${hanjuFactionName(def.faction)} ${def.name}` + (att.hp > 0 ? "，继续行军" : ""), "good");
      demoteTracked(def);
    } else if (result === "def") {
      s.stat.lost += 1;
      if (marchOfAtt) removeMarch(s, marchOfAtt.id);
      pushLog(s, `野战：${att.name} 不敌 ${hanjuFactionName(def.faction)} ${def.name}，败退下野`, "bad");
      demoteTracked(att);
    } else {
      if (marchOfAtt) {
        removeMarch(s, marchOfAtt.id);
        att.status = "idle";
        att.cityId = marchOfAtt.path[0] ?? att.cityId;
      }
      pushLog(s, `${att.name} 摆脱 ${def.name}，退回 ${hanjuCityName(att.cityId)}`, "info");
    }
    s.pendingBattle = null;
    s.lastBattleReward = reward;
    checkEnd(s);
    return s;
  }

  // 攻城 / 守城（b.cityId 存在）
  if (!city) { s.pendingBattle = null; return s; }

  const wave = Math.max(1, Math.round(Number(b.wave) || 1));
  const waves = Math.max(wave, Math.round(Number(b.wavesTotal) || 1), cityBattleWaves(s, city));

  if (b.kind === "siege") {
    if (result === "att") {
      s.stat.won += 1;
      awardExp(att, HANJU_VICTORY_EXP_CITY);
      demoteTracked(def);
      pushLog(s, `${att.name} 击破 ${hanjuCityName(city.id)} 守将 ${def.name}` + (waves > 1 ? `（第 ${wave}/${waves} 战）` : ""), "good");
      const nextDef = s.generals.find((g) => g.faction === city.owner && g.status === "idle" && g.cityId === city.id && g.id !== def.id);
      // 场次 = min(城防等级, 守将数)：还有守将且未打满场次才继续叫阵；否则城破（captureCity 会把剩余守将全部下野）
      if (nextDef && att.hp > 0 && wave < waves) {
        s.lastBattleReward = reward;
        s.pendingBattle = buildCityBattle(s, "siege", att, city, wave + 1, waves, nextDef);
        return s;
      }
      const income = hanjuCityMonthlyIncome(s, city.id);
      const march = s.marches.find((m) => m.generalId === att.id) ?? null;
      captureCity(s, city, att, march);
      // 城破胜利：结算该城收入（按城破前城防计算），并记入战报。
      s.coins += income;
      reward.cityIncome += income;
      reward.coinsTotal += income;
      pushLog(s, `${hanjuCityName(city.id)} 攻城胜利，结算城收入 +${income} 半熟币（现有 ${s.coins}）`, "good");
    } else if (result === "def") {
      s.stat.lost += 1;
      if (marchOfAtt) removeMarch(s, marchOfAtt.id);
      pushLog(s, `${att.name} 攻城失利，败于 ${def.name} 麾下，下野`, "bad");
      demoteTracked(att);
    } else {
      if (marchOfAtt) {
        removeMarch(s, marchOfAtt.id);
        att.status = "idle";
        att.cityId = marchOfAtt.path[0] ?? att.cityId;
      }
      pushLog(s, `${att.name} 自 ${hanjuCityName(city.id)} 城下撤兵，退回 ${hanjuCityName(att.cityId)}`, "info");
    }
    s.pendingBattle = null;
    s.lastBattleReward = reward;
    checkEnd(s);
    return s;
  }

  // defend：AI（att）攻打玩家城池，玩家（def）守城
  if (result === "def") {
    s.stat.won += 1;
    awardExp(def, HANJU_VICTORY_EXP_CITY);
    if (marchOfAtt) removeMarch(s, marchOfAtt.id);
    demoteTracked(att);
    pushLog(s, `守城：${def.name} 击退 ${hanjuFactionName(att.faction)} ${att.name}，守住 ${hanjuCityName(city.id)}`, "good");
    settleCityIncome(city);
    s.pendingBattle = null;
  } else {
    s.stat.lost += 1;
    demoteTracked(def);
    pushLog(s, `守城：${def.name} 不敌 ${hanjuFactionName(att.faction)} ${att.name}，${hanjuCityName(city.id)} 告急`, "bad");
    const nextDef = s.generals.find((g) => g.faction === "player" && g.status === "idle" && g.cityId === city.id && g.id !== def.id);
    // 场次 = min(城防等级, 守将数)：1 级城即使多将也只打 1 场，败则城陷、全城守将下野
    if (nextDef && att.hp > 0 && wave < waves) {
      s.lastBattleReward = reward;
      s.pendingBattle = buildCityBattle(s, "defend", att, city, wave + 1, waves, nextDef);
      return s;
    }
    // 守军尽没 / 场次打完 → 城陷：captureCity 会把仍在城中的我方武将全部下野
    const march = s.marches.find((m) => m.generalId === att.id) ?? null;
    captureCity(s, city, att, march);
    s.pendingBattle = null;
  }
  s.lastBattleReward = reward;
  checkEnd(s);
  return s;
}

/* ------------------------------ 月末庆典 ------------------------------ */

function pickPlayerCityEvent(s: HanjuState, city: HanjuCityState): HanjuCityEvent {
  const name = hanjuCityName(city.id);
  const rolls: { kind: HanjuCityEventKind; w: number }[] = [
    { kind: "harvest", w: 22 },
    { kind: "poor", w: 17 },
    { kind: "draw", w: 22 },
    { kind: "merchant", w: 12 },
    { kind: "recruit", w: 10 },
    { kind: "plague", w: 6 },
    { kind: "fortify", w: 8 },
    { kind: "bandit", w: 5 },
  ];
  const total = rolls.reduce((sum, r) => sum + r.w, 0);
  let roll = nextRand(s) * total;
  let kind: HanjuCityEventKind = "calm";
  for (const r of rolls) {
    roll -= r.w;
    if (roll <= 0) { kind = r.kind; break; }
  }
  const ev: HanjuCityEvent = { cityId: city.id, cityName: name, owner: city.owner, kind, title: "", text: "", picked: null, resolved: true, coins: 0 };
  const garrison = s.generals.filter((g) => g.faction === "player" && g.status === "idle" && g.cityId === city.id);

  if (kind === "harvest") {
    city.incomeMul = 2;
    ev.title = "丰收";
    ev.text = `${name} 风调雨顺，本月城收入翻倍！`;
  } else if (kind === "poor") {
    city.incomeMul = 0.5;
    ev.title = "欠收";
    ev.text = `${name} 遭遇灾年，本月城收入减半。`;
  } else if (kind === "draw") {
    ev.title = "三选一 · 将星来投";
    ev.resolved = false;
    // 候选：优先在野（战败 / 被解雇的武将），不足再从武将池补
    const used = new Set(s.generals.map((g) => g.name));
    const wander = shuffleWith(s.generals.filter((g) => g.status === "wander"), () => nextRand(s));
    const cands: HanjuChar[] = [];
    for (const w of wander.slice(0, 2)) {
      // 武将的武 / 智 / 速已是常规剧情原值，直接作为候选
      cands.push({ name: w.name, str: w.str, ler: w.ler, spd: w.spd });
    }
    const poolRest = shuffleWith(s.pool.filter((c) => !used.has(c.name)), () => nextRand(s));
    for (const c of poolRest) {
      if (cands.length >= 3) break;
      cands.push({ ...c });
    }
    ev.candidates = cands.slice(0, 3);
    ev.text = `${name} 月末庆典：三位豪杰慕名而来，可选一位加入（城中驻守上限 5 将）。`;
  } else if (kind === "merchant") {
    const coins = 30 + randInt(s, 41);
    s.coins += coins;
    ev.coins = coins;
    ev.title = "商队来访";
    ev.text = `${name} 商队云集，税收进项 +${coins} 半熟币。`;
  } else if (kind === "recruit") {
    let added = 0;
    for (const g of garrison) {
      if (g.soldiers < HANJU_SQUAD_MAX) { g.soldiers += 1; added += 1; }
    }
    ev.title = "流民投军";
    ev.text = added > 0 ? `${name} 流民投军，${added} 名武将各补 1 名杂兵。` : `${name} 流民来投，但城中杂兵已满编。`;
  } else if (kind === "plague") {
    let hit = 0;
    for (const g of garrison) {
      if (g.hp > 1 || g.soldiers > 0) hit += 1;
      g.hp = Math.max(1, Math.round(g.hp * 0.85));
      g.soldiers = Math.max(0, g.soldiers - 1);
    }
    ev.title = "瘟疫";
    ev.text = hit > 0 ? `${name} 军中时疫，守将兵力 -15%，各折 1 名杂兵。` : `${name} 城中安然无恙。`;
  } else if (kind === "fortify") {
    if (city.defense < HANJU_MAX_DEFENSE) {
      city.defense += 1;
      ev.title = "城防修缮";
      ev.text = `${name} 乡绅捐修城防，城防升至 Lv${city.defense}。`;
    } else {
      ev.title = "城防已固";
      ev.text = `${name} 城防已满 Lv${HANJU_MAX_DEFENSE}，修缮无事。`;
    }
  } else if (kind === "bandit") {
    const loss = Math.min(s.coins, 20 + randInt(s, 21));
    s.coins -= loss;
    ev.coins = -loss;
    ev.title = "山贼劫掠";
    ev.text = `${name} 遭山贼劫掠，损失 ${loss} 半熟币。`;
  } else {
    ev.title = "平安无事";
    ev.text = `${name} 本月风平浪静。`;
  }
  city.lastEvent = ev.title;
  return ev;
}

function pickAiCityEvent(s: HanjuState, city: HanjuCityState): HanjuCityEvent {
  const name = hanjuCityName(city.id);
  const ev: HanjuCityEvent = { cityId: city.id, cityName: name, owner: city.owner, kind: "calm", title: "平安无事", text: `${name} 本月风平浪静。`, resolved: true };
  const roll = nextRand(s);
  if (roll < 0.2) {
    city.incomeMul = 2;
    ev.kind = "harvest"; ev.title = "丰收"; ev.text = `${name} 丰收。`;
  } else if (roll < 0.36) {
    city.incomeMul = 0.5;
    ev.kind = "poor"; ev.title = "欠收"; ev.text = `${name} 欠收。`;
  } else if (roll < 0.55 && city.defense < HANJU_MAX_DEFENSE) {
    city.defense += 1;
    ev.kind = "fortify"; ev.title = "城防修缮"; ev.text = `${name} 城防升至 Lv${city.defense}。`;
  }
  city.lastEvent = ev.title;
  return ev;
}

function startFestival(s: HanjuState) {
  const joins: { name: string; cityId: string }[] = [];
  // 1) 下野武将：月末概率加入其他城（避开原势力）
  for (const g of s.generals) {
    if (g.status !== "wander") continue;
    if (nextRand(s) > HANJU_WANDER_JOIN_CHANCE) continue;
    const options = s.cities.filter((c) => c.owner !== g.lastFaction
      && s.generals.filter((x) => x.faction === c.owner && x.status === "idle" && x.cityId === c.id).length < HANJU_GARRISON_MAX);
    if (!options.length) continue;
    const city = options[randInt(s, options.length)];
    g.faction = city.owner;
    g.status = "idle";
    g.cityId = city.id;
    g.hp = g.maxHp;
    g.soldiers = Math.max(1, Math.min(HANJU_SQUAD_MAX, g.soldiers || 1));
    g.lastFaction = undefined;
    g.defeatedMonth = undefined;
    joins.push({ name: g.name, cityId: city.id });
    pushLog(s, `败将 ${g.name} 流落至 ${hanjuCityName(city.id)}，投效 ${hanjuFactionName(city.owner)}`, city.owner === "player" ? "good" : "info");
  }
  // 2) 各城随机事件：我方城在前（需要玩家处理），其余城池随后
  const ordered = [...s.cities].sort((a, c) => (a.owner === "player" ? -1 : 0) - (c.owner === "player" ? -1 : 0));
  const events: HanjuCityEvent[] = [];
  for (const city of ordered) {
    events.push(city.owner === "player" ? pickPlayerCityEvent(s, city) : pickAiCityEvent(s, city));
  }
  s.festival = {
    month: s.month,
    events,
    cursor: 0,
    stage: "events",
    income: [],
    incomeTotal: 0,
    wanderJoins: joins,
    extraCoins: 0,
  };
  pushLog(s, `—— 月末庆典（第 ${s.month} 月）——`, "info");
}

/** 三选一：选第 index 位候选加入（加入事件所在城；该城满员则去其他有空位的我方城）。 */
export function hanjuFestivalPick(state: HanjuState, index: number): { ok: boolean; state: HanjuState; message: string } {
  const f = state.festival;
  if (!f || f.stage !== "events") return { ok: false, state, message: "当前不在庆典事件阶段" };
  const ev = f.events[f.cursor];
  if (!ev || ev.kind !== "draw" || ev.resolved) return { ok: false, state, message: "该事件无法选择" };
  const s = cloneState(state);
  const fest = s.festival!;
  const e = fest.events[fest.cursor];
  // 放弃必须先于候选校验：index=-1 时 e.candidates[-1] 为 undefined，否则永远无法放弃而卡死。
  if (index < 0) { e.picked = -1; e.resolved = true; return { ok: true, state: s, message: "放弃了这次招揽" }; }
  const cand = e.candidates?.[index];
  if (!cand) return { ok: false, state, message: "没有这位候选" };
  // 找一座有空位的我方城
  const roomCity = [e.cityId, ...s.cities.filter((c) => c.owner === "player" && c.id !== e.cityId).map((c) => c.id)]
    .find((cid) => {
      const c = hanjuCity(s, cid);
      return c && c.owner === "player" && s.generals.filter((g) => g.faction === "player" && g.status === "idle" && g.cityId === cid).length < HANJU_GARRISON_MAX;
    });
  if (!roomCity) {
    // 各城驻守均满 5 将：允许选将并折算赏金入账，避免既不能选也不能放弃的死局。
    s.coins += HANJU_FULL_GARRISON_COINS;
    e.picked = index;
    e.resolved = true;
    e.fullComp = HANJU_FULL_GARRISON_COINS;
    e.coins = (e.coins ?? 0) + HANJU_FULL_GARRISON_COINS;
    pushLog(s, `各城驻守已满 ${HANJU_GARRISON_MAX} 将，${cand.name} 留赠赏金 +${HANJU_FULL_GARRISON_COINS} 半熟币`, "good");
    return { ok: true, state: s, message: `${cand.name} 无法入城（各城驻守已满），留赠赏金 +${HANJU_FULL_GARRISON_COINS} 半熟币` };
  }
  // 若是已在野的武将：直接归队（保留原数值）
  const existing = s.generals.find((g) => g.name === cand.name && g.status === "wander");
  if (existing) {
    existing.faction = "player";
    existing.status = "idle";
    existing.cityId = roomCity;
    existing.hp = existing.maxHp;
    existing.soldiers = Math.max(2, existing.soldiers);
    existing.lastFaction = undefined;
    existing.defeatedMonth = undefined;
  } else {
    s.generals.push(makeGeneral(s, cand, "player", roomCity, 2));
  }
  e.picked = index;
  e.resolved = true;
  pushLog(s, `${cand.name} 加入 半熟军，入驻 ${hanjuCityName(roomCity)}`, "good");
  return { ok: true, state: s, message: `${cand.name} 加入半熟军，入驻 ${hanjuCityName(roomCity)}！` };
}

/** 庆典事件：前进到下一条（若还有未处理的三选一则不能跳过）。全部看完 → 进入收入结算。 */
export function hanjuFestivalNext(state: HanjuState): HanjuState {
  const f = state.festival;
  if (!f || f.stage !== "events") return state;
  const ev = f.events[f.cursor];
  if (ev && ev.kind === "draw" && !ev.resolved) return state;
  const s = cloneState(state);
  const fest = s.festival!;
  if (fest.cursor < fest.events.length - 1) {
    fest.cursor += 1;
    return s;
  }
  // 结算各城收入（半熟币）
  const income: HanjuFestival["income"] = [];
  let total = 0;
  for (const c of s.cities) {
    // 先把所有城的倍率读出来（敌方城不入账，仅重置）
    if (c.owner !== "player") { c.incomeMul = 1; continue; }
    const base = hanjuCityIncome(c.id, c.defense);
    const mul = c.incomeMul ?? 1;
    const coins = Math.round(base * mul);
    income.push({ cityId: c.id, cityName: hanjuCityName(c.id), base, mul, coins });
    total += coins;
    c.incomeMul = 1;
  }
  s.coins += total;
  fest.income = income;
  fest.incomeTotal = total;
  fest.extraCoins = fest.events.reduce((sum, e) => sum + (e.coins ?? 0), 0);
  fest.stage = "income";
  pushLog(s, `第 ${s.month} 月 城收入结算：${income.map((r) => `${r.cityName} +${r.coins}${r.mul !== 1 ? `（×${r.mul}）` : ""}`).join("，") || "无城"}，合计 +${total} 半熟币`, "good");
  return s;
}

/** 收入结算完毕 → 进入内政管理（发放俸禄、刷新各城征募额度）。 */
export function hanjuFestivalToDomestic(state: HanjuState): HanjuState {
  const f = state.festival;
  if (!f || f.stage !== "income") return state;
  const s = cloneState(state);
  let salaryTotal = 0;
  for (const g of s.generals) {
    if (g.faction === "player") salaryTotal += g.salary;
  }
  s.coins -= salaryTotal;
  for (const c of s.cities) {
    if (c.owner === "player") {
      c.recruitLeft = hanjuRecruitCap(c.defense);
      c.fortified = false;
    }
  }
  s.domestic = { month: s.month, salaryTotal, dismissed: [], note: null, forced: s.coins < 0 ? false : undefined };
  s.festival = null;
  if (s.coins < 0) {
    pushLog(s, `俸禄结算 -${salaryTotal} 半熟币，财政赤字 ${s.coins}！需解雇武将补足（每解雇 1 名 +${HANJU_DISMISS_COINS} 半熟币）`, "bad");
  } else {
    pushLog(s, `俸禄结算 -${salaryTotal} 半熟币，国库余 ${s.coins} 半熟币`, "info");
  }
  return s;
}

/* ------------------------------ 内政管理 ------------------------------ */

export interface HanjuDomesticResult {
  ok: boolean;
  state: HanjuState;
  message: string;
}

/** 解雇一名驻城武将（财政为负时）：立即补充 HANJU_DISMISS_COINS 半熟币，武将成为在野。 */
export function hanjuDomesticDismiss(state: HanjuState, generalId: string): HanjuDomesticResult {
  const d = state.domestic;
  if (!d) return { ok: false, state, message: "当前不在内政管理" };
  if (state.coins >= 0) return { ok: false, state, message: "财政未赤字，无需解雇" };
  const s = cloneState(state);
  const g = hanjuGeneral(s, generalId);
  if (!g || g.faction !== "player" || g.status !== "idle") return { ok: false, state, message: "只能解雇驻城中待命的武将" };
  defeatGeneral(s, g, false);
  g.hp = g.maxHp;
  s.coins += HANJU_DISMISS_COINS;
  s.domestic!.dismissed.push({ id: g.id, name: g.name, coins: HANJU_DISMISS_COINS });
  pushLog(s, `财政赤字，解雇 ${g.name} 补足财政 +${HANJU_DISMISS_COINS} 半熟币`, "bad");
  return { ok: true, state: s, message: `已解雇 ${g.name}，财政 +${HANJU_DISMISS_COINS} 半熟币` };
}

export interface HanjuFortifyQuote {
  /** 未打折的基础修缮费 = 当前城防 × HANJU_FORTIFY_BASE_COST。 */
  base: number;
  /** 城中待命武将最高智力（无待命武将则 0）。 */
  intel: number;
  /** 智力减费百分比（0–50）。 */
  discountPct: number;
  /** 实际修缮费（至少 1）。 */
  cost: number;
}

/**
 * 内政修缮城防报价：城中待命武将智力越高越便宜（最高智力 255 时减 50%，封顶半价）。
 * 规则与内政面板共用同一口径。
 */
export function hanjuFortifyQuote(state: Pick<HanjuState, "generals" | "cities">, cityId: string): HanjuFortifyQuote {
  const city = state.cities.find((c) => c.id === cityId);
  if (!city) return { base: 0, intel: 0, discountPct: 0, cost: 0 };
  const base = HANJU_FORTIFY_BASE_COST * Math.max(1, Math.round(Number(city.defense) || 1));
  let intel = 0;
  for (const g of state.generals) {
    if (g.faction !== city.owner || g.status !== "idle" || g.cityId !== city.id) continue;
    intel = Math.max(intel, Math.max(0, Math.min(255, Math.round(Number(g.ler) || 0))));
  }
  const cut = Math.min(HANJU_FORTIFY_INTEL_MAX_DISCOUNT, intel / (255 / HANJU_FORTIFY_INTEL_MAX_DISCOUNT));
  const cost = Math.max(1, Math.round(base * (1 - cut)));
  return { base, intel, discountPct: Math.round(cut * 100), cost };
}

/**
 * 征募兵士：每城每月名额 = 城防等级 × 8，每名 HANJU_SOLDIER_COST。
 * 优先补到指定的（或杂兵位最少的）待命武将；武将满编后多招的兵士进入城内预备兵士，
 * 在武将出城（派遣 / 出兵）前与守城战前自动补满 4 个杂兵位。
 */
export function hanjuDomesticRecruit(state: HanjuState, cityId: string, generalId?: string): HanjuDomesticResult {
  const s0 = state;
  if (!s0.domestic) return { ok: false, state, message: "当前不在内政管理" };
  const city = hanjuCity(s0, cityId);
  if (!city || city.owner !== "player") return { ok: false, state, message: "只能在我方城池征兵" };
  const cap = hanjuRecruitCap(city.defense);
  if ((city.recruitLeft ?? 0) <= 0) return { ok: false, state, message: `${hanjuCityName(cityId)} 本月征募名额已用完（名额 = 城防 Lv${city.defense} × ${HANJU_RECRUIT_PER_DEF} = ${cap}）` };
  if (s0.coins < HANJU_SOLDIER_COST) return { ok: false, state, message: `半熟币不足（征募 1 名需 ${HANJU_SOLDIER_COST}）` };
  const owned = s0.generals.filter((g) => g.faction === "player" && g.status === "idle" && g.cityId === cityId);
  if (generalId && !owned.some((x) => x.id === generalId)) return { ok: false, state, message: "该武将不在城中待命" };
  if (owned.length === 0 && !generalId && s0.generals.some((g) => g.faction === "player" && g.cityId === cityId)) {
    return { ok: false, state, message: `${hanjuCityName(cityId)} 暂无待命武将可接收兵士` };
  }
  const under = owned.filter((g) => g.soldiers < HANJU_SQUAD_MAX);
  const g = generalId
    ? under.find((x) => x.id === generalId)
    : under.slice().sort((a, c) => a.soldiers - c.soldiers)[0];
  if (!g && (city.reserve ?? 0) >= HANJU_RESERVE_MAX) {
    return { ok: false, state, message: `${hanjuCityName(cityId)} 预备兵士已满（${HANJU_RESERVE_MAX}），且城中武将杂兵位已满` };
  }
  const s = cloneState(s0);
  const c2 = hanjuCity(s, cityId)!;
  c2.recruitLeft = (c2.recruitLeft ?? 0) - 1;
  s.coins -= HANJU_SOLDIER_COST;
  if (g) {
    const g2 = hanjuGeneral(s, g.id)!;
    g2.soldiers = Math.min(HANJU_SQUAD_MAX, g2.soldiers + 1);
    return { ok: true, state: s, message: `征募 1 名兵士补充到 ${g2.name} 麾下（-${HANJU_SOLDIER_COST} 半熟币）` };
  }
  c2.reserve = Math.min(HANJU_RESERVE_MAX, Math.max(0, Math.round(Number(c2.reserve) || 0)) + 1);
  return { ok: true, state: s, message: `征募 1 名兵士存入 ${hanjuCityName(cityId)}（预备兵士 ${c2.reserve}），出城前 / 守城战前自动补入（-${HANJU_SOLDIER_COST} 半熟币）` };
}

/** 修缮城防：花费 = 当前城防 × 70 × 智力折扣（城中待命武将最高智力，最高减 50%），城防 +1（最高 5 级，每城每月一次）。 */
export function hanjuDomesticFortify(state: HanjuState, cityId: string): HanjuDomesticResult {
  if (!state.domestic) return { ok: false, state, message: "当前不在内政管理" };
  const city = hanjuCity(state, cityId);
  if (!city || city.owner !== "player") return { ok: false, state, message: "只能修缮我方城池" };
  if (city.defense >= HANJU_MAX_DEFENSE) return { ok: false, state, message: "城防已达最高 Lv5" };
  if (city.fortified) return { ok: false, state, message: "本月已修缮过该城城防" };
  const quote = hanjuFortifyQuote(state, cityId);
  const cost = quote.cost;
  if (state.coins < cost) return { ok: false, state, message: `半熟币不足（修缮需 ${cost}）` };
  const s = cloneState(state);
  const c2 = hanjuCity(s, cityId)!;
  s.coins -= cost;
  c2.defense = Math.min(HANJU_MAX_DEFENSE, c2.defense + 1);
  c2.fortified = true;
  const cutText = quote.discountPct > 0 ? `，最高智 ${quote.intel} 减 ${quote.discountPct}%` : "";
  pushLog(s, `修缮 ${hanjuCityName(cityId)} 城防（-${cost} 半熟币${cutText}），城防升至 Lv${c2.defense}`, "good");
  return { ok: true, state: s, message: `${hanjuCityName(cityId)} 城防升至 Lv${c2.defense}（-${cost} 半熟币${cutText}）` };
}

/** 结束内政：财政必须不为负；进入下个月。 */
export function hanjuDomesticEnd(state: HanjuState): HanjuDomesticResult {
  if (!state.domestic) return { ok: false, state, message: "当前不在内政管理" };
  if (state.coins < 0) return { ok: false, state, message: `财政仍为负（${state.coins}），请解雇武将补足` };
  const s = cloneState(state);
  const ended = s.month;
  s.domestic = null;
  s.month = ended + 1;
  s.clock = 0;
  s.nextAiAt = 4200;
  // 行军中的单位：时间轴顺延一个月（clock 重置为 0）
  for (const m of s.marches) m.departAt -= HANJU_MONTH_MS;
  for (const k of Object.keys(s.aiNext ?? {})) {
    s.aiNext[k] = Math.max(1800, (Number(s.aiNext[k]) || 0) - HANJU_MONTH_MS);
  }
  // 城中的武将休整：回复 20% 兵力
  for (const g of s.generals) {
    if (g.status !== "idle") continue;
    const c = hanjuCity(s, g.cityId);
    if (!c || c.owner !== g.faction) continue;
    g.hp = Math.min(g.maxHp, g.hp + Math.round(g.maxHp * 0.2));
  }
  s.stat = s.stat ?? { won: 0, lost: 0, captured: 0, months: 0 };
  s.stat.months = ended;
  pushLog(s, `—— 第 ${s.month} 月 开始 ——`, "info");
  return { ok: true, state: s, message: `第 ${s.month} 月开始` };
}

/* ------------------------------ 读档校验 ------------------------------ */

/** 读档校验：只接受 v2 存档；结构损坏返回 null（组件会视为本期未开局）。 */
export function normalizeHanjuState(raw: unknown): HanjuState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<HanjuState> & Record<string, unknown>;
  if (r.v !== 2) return null;
  if (typeof r.season !== "string" || !r.season) return null;
  if (!Array.isArray(r.cities) || !Array.isArray(r.generals) || !Array.isArray(r.marches)) return null;
  const season = r.season;
  const pool: HanjuChar[] = Array.isArray(r.pool)
    ? (r.pool as HanjuChar[]).filter((c) => c && typeof c.name === "string").map((c) => ({ name: c.name, str: Number(c.str) || 0, ler: Number(c.ler) || 0, spd: Number(c.spd) || 0 }))
    : [];

  const cities: HanjuCityState[] = [];
  for (const def of HANJU_CITIES) {
    const got = (r.cities as HanjuCityState[]).find((c) => c && c.id === def.id);
    const defense = clampNum(Math.round(Number(got?.defense) || def.defense), 1, HANJU_MAX_DEFENSE);
    cities.push({
      id: def.id,
      owner: got && typeof got.owner === "string" ? got.owner : def.id === HANJU_START_CITY ? "player" : hanjuCityFaction(def.id),
      defense,
      incomeMul: Number.isFinite(Number(got?.incomeMul)) && Number(got?.incomeMul) > 0 ? Number(got?.incomeMul) : 1,
      recruitLeft: clampNum(Math.round(Number(got?.recruitLeft) || 0), 0, hanjuRecruitCap(defense)),
      reserve: clampNum(Math.round(Number(got?.reserve) || 0), 0, HANJU_RESERVE_MAX),
      fortified: Boolean(got?.fortified),
      lastEvent: typeof got?.lastEvent === "string" ? got.lastEvent : undefined,
    });
  }

  const total = (s: number, lo: number, hi: number) => clampNum(Math.round(Number(s) || 0), lo, hi);
  const generals: HanjuGeneral[] = [];
  const seenIds = new Set<string>();
  for (const g of r.generals as HanjuGeneral[]) {
    if (!g || typeof g.name !== "string" || !g.name) continue;
    const st = hanjuGeneralStats({ name: g.name, str: 0, ler: 0, spd: 0 });
    const str = Number.isFinite(Number(g.str)) ? Number(g.str) : st.str;
    const ler = Number.isFinite(Number(g.ler)) ? Number(g.ler) : st.ler;
    const spd = Number.isFinite(Number(g.spd)) ? Number(g.spd) : st.spd;
    const level = total(g.level || 1, 1, HANJU_LEVEL_MAX);
    const stats = hanjuGeneralStats({ name: g.name, str, ler, spd, level });
    const exp = level >= HANJU_LEVEL_MAX ? 0 : total(g.exp, 0, HANJU_LEVEL_EXP - 1);
    const maxHp = stats.hp;
    let id = typeof g.id === "string" && g.id ? g.id : `g${generals.length + 1}`;
    while (seenIds.has(id)) id = `${id}x`;
    seenIds.add(id);
    const faction = typeof g.faction === "string" && g.faction ? g.faction : "wander";
    const status = g.status === "march" || g.status === "wander" ? g.status : "idle";
    generals.push({
      id,
      name: g.name,
      faction,
      cityId: typeof g.cityId === "string" ? g.cityId : HANJU_START_CITY,
      hp: total(g.hp, 0, maxHp),
      maxHp,
      str,
      ler,
      spd,
      atk: stats.atk,
      def: stats.def,
      soldiers: total(g.soldiers, 0, HANJU_SQUAD_MAX),
      salary: Math.max(1, Math.round(Number(g.salary) || hanjuSalaryOf({ str, ler, spd }))),
      status,
      level,
      exp,
      defeatedMonth: Number.isFinite(Number(g.defeatedMonth)) ? Number(g.defeatedMonth) : undefined,
      lastFaction: typeof g.lastFaction === "string" ? g.lastFaction : undefined,
    });
  }

  const gids = new Set(generals.map((g) => g.id));
  const marches: HanjuMarch[] = [];
  for (const m of r.marches as HanjuMarch[]) {
    if (!m || !gids.has(m.generalId) || !Array.isArray(m.path) || m.path.length < 2) continue;
    if (!m.path.every((p) => Boolean(HANJU_CITY_BY_ID[p]))) continue;
    marches.push({
      id: typeof m.id === "string" ? m.id : `m${marches.length + 1}`,
      generalId: m.generalId,
      faction: typeof m.faction === "string" ? m.faction : "player",
      path: m.path.slice(),
      departAt: Number(m.departAt) || 0,
      leg: clampNum(Math.round(Number(m.leg) || 1), 1, m.path.length),
      targetCityId: HANJU_CITY_BY_ID[m.targetCityId] ? m.targetCityId : m.path[m.path.length - 1],
    });
  }
  // 行军中的武将状态对齐
  const marching = new Set(marches.map((m) => m.generalId));
  for (const g of generals) {
    if (marching.has(g.id)) g.status = "march";
    else if (g.status === "march") g.status = "idle";
  }

  const status: HanjuStatus = r.status === "won" || r.status === "lost" ? r.status : "playing";
  const nextId = Math.max(1, Math.round(Number(r.nextId) || 1), generals.length + marches.length + 10);

  const log: HanjuLogEntry[] = Array.isArray(r.log)
    ? (r.log as HanjuLogEntry[]).filter((l) => l && typeof l.text === "string").slice(0, 60).map((l) => ({
      month: Number(l.month) || 1,
      clock: Number(l.clock) || 0,
      text: l.text,
      tone: l.tone === "good" || l.tone === "bad" ? l.tone : "info",
    }))
    : [];

  const state: HanjuState = {
    v: 2,
    season,
    seed: Number(r.seed) >>> 0 || 1,
    rng: Number(r.rng) >>> 0 || 12345,
    month: Math.max(1, Math.round(Number(r.month) || 1)),
    clock: clampNum(Number(r.clock) || 0, 0, HANJU_MONTH_MS),
    nextAiAt: Number.isFinite(Number(r.nextAiAt)) ? Number(r.nextAiAt) : 1800,
    aiNext: r.aiNext && typeof r.aiNext === "object" ? { ...(r.aiNext as Record<string, number>) } : {},
    coins: Math.round(Number(r.coins) || 0),
    status,
    cities,
    generals,
    marches,
    log,
    nextId,
    rewardClaimed: Boolean(r.rewardClaimed),
    pendingBattle: (() => {
      if (!(r.pendingBattle && typeof r.pendingBattle === "object" && Array.isArray((r.pendingBattle as HanjuBattleState).units))) return null;
      const pb = r.pendingBattle as HanjuBattleState;
      const attLv = generals.find((g) => g.id === pb.attackerId)?.level ?? 1;
      const defLv = generals.find((g) => g.id === pb.defenderId)?.level ?? 1;
      return {
        ...pb,
        units: pb.units.map((u) => ({
          ...u,
          level: clampNum(Math.round(Number(u.level) || (u.side === "att" ? attLv : defLv)), 1, HANJU_LEVEL_MAX),
        })),
        attWise: pb.attWise ? { ...pb.attWise, level: clampNum(Math.round(Number(pb.attWise.level) || attLv), 1, HANJU_LEVEL_MAX) } : pb.attWise,
        defWise: pb.defWise ? { ...pb.defWise, level: clampNum(Math.round(Number(pb.defWise.level) || defLv), 1, HANJU_LEVEL_MAX) } : pb.defWise,
      };
    })(),
    lastBattleReward: (() => {
      const lr = r.lastBattleReward as Partial<HanjuBattleReward> | null | undefined;
      if (!lr || typeof lr !== "object" || typeof lr.title !== "string") return null;
      return {
        battleId: String(lr.battleId ?? ""),
        title: lr.title,
        cityIncome: Math.max(0, Math.round(Number(lr.cityIncome) || 0)),
        exp: Math.max(0, Math.round(Number(lr.exp) || 0)),
        coinsTotal: Math.max(0, Math.round(Number(lr.coinsTotal) || 0)),
        levelUps: Array.isArray(lr.levelUps) ? lr.levelUps.slice(0, 8) : [],
        demotions: Array.isArray(lr.demotions) ? lr.demotions.slice(0, 8) : [],
      };
    })(),
    festival: r.festival && typeof r.festival === "object" && Array.isArray((r.festival as HanjuFestival).events)
      ? {
        ...(r.festival as HanjuFestival),
        events: (r.festival as HanjuFestival).events.filter((e) => e && HANJU_CITY_BY_ID[e.cityId]),
        income: Array.isArray((r.festival as HanjuFestival).income) ? (r.festival as HanjuFestival).income : [],
        wanderJoins: Array.isArray((r.festival as HanjuFestival).wanderJoins) ? (r.festival as HanjuFestival).wanderJoins : [],
      }
      : null,
    domestic: r.domestic && typeof r.domestic === "object"
      ? { ...(r.domestic as HanjuDomestic), dismissed: Array.isArray((r.domestic as HanjuDomestic).dismissed) ? (r.domestic as HanjuDomestic).dismissed : [] }
      : null,
    pool,
    stat: r.stat && typeof r.stat === "object"
      ? { won: Number((r.stat as HanjuState["stat"])!.won) || 0, lost: Number((r.stat as HanjuState["stat"])!.lost) || 0, captured: Number((r.stat as HanjuState["stat"])!.captured) || 0, months: Number((r.stat as HanjuState["stat"])!.months) || 0 }
      : { won: 0, lost: 0, captured: 0, months: 0 },
  };
  return state;
}